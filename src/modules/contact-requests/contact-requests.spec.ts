import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ContactRequestsService } from './contact-requests.service';
import { AdminContactRequestsQueryDto } from './dto/admin/admin-contact-requests-query.dto';
import { CreateContactRequestDto } from './dto/public/create-contact-request.dto';
import { ContactRequest } from './entities/contact-request.entity';
import {
  AdminContactRequestsSort,
  ContactRequestStatus,
  ContactSubject,
} from './enums';
import { MESSAGE_EXCERPT_LENGTH } from './constants/contact-request.constants';

type Call = [string, unknown[]];

const VALID_BODY = {
  firstName: '  Maria ',
  lastName: 'Puig',
  email: '  Maria@Example.COM ',
  subject: ContactSubject.VOLUNTEERING,
  message: '  Hola!  ',
  privacyAccepted: true,
};

async function errorsFor(body: Record<string, unknown>) {
  const dto = plainToInstance(CreateContactRequestDto, body);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { dto, properties: errors.map(({ property }) => property) };
}

describe('Contact requests', () => {
  describe('CreateContactRequestDto', () => {
    it('accepts a valid body without last name and normalizes it', async () => {
      const { lastName: _lastName, ...body } = VALID_BODY;
      const { dto, properties } = await errorsFor(body);
      expect(properties).toEqual([]);
      expect(dto.firstName).toBe('Maria');
      expect(dto.email).toBe('maria@example.com');
      expect(dto.message).toBe('Hola!');
    });

    it.each([
      ['an invalid subject', { subject: 'spam' }, 'subject'],
      ['privacy not accepted', { privacyAccepted: false }, 'privacyAccepted'],
      ['a missing message', { message: '   ' }, 'message'],
      ['an invalid email', { email: 'nope' }, 'email'],
      ['an unknown field', { phone: '600000000' }, 'phone'],
    ])('rejects %s', async (_label, override, property) => {
      const { properties } = await errorsFor({ ...VALID_BODY, ...override });
      expect(properties).toEqual([property]);
    });
  });

  describe('ContactRequestsService', () => {
    let service: ContactRequestsService;
    let insert: jest.Mock;
    let query: jest.Mock;
    let calls: Call[];

    beforeEach(async () => {
      insert = jest.fn().mockResolvedValue(undefined);
      query = jest.fn().mockResolvedValue([{ sequence: '7' }]);
      calls = [];
      const rows = [
        Object.assign(new ContactRequest(), {
          id: 'r1',
          referenceNumber: 'CT-0007',
          firstName: 'Maria',
          lastName: null,
          email: 'maria@example.com',
          subject: ContactSubject.OTHER,
          status: ContactRequestStatus.PENDING,
          message: 'x'.repeat(MESSAGE_EXCERPT_LENGTH + 50),
          createdAt: new Date('2026-01-01T00:00:00Z'),
        }),
      ];
      const qb: unknown = new Proxy(
        {},
        {
          get:
            (_target, method: string) =>
            (...args: unknown[]) => {
              calls.push([method, args]);
              return method === 'getManyAndCount'
                ? Promise.resolve([rows, 1])
                : qb;
            },
        },
      );
      const moduleRef = await Test.createTestingModule({
        providers: [
          ContactRequestsService,
          {
            provide: getRepositoryToken(ContactRequest),
            useValue: { insert, query, createQueryBuilder: () => qb },
          },
        ],
      }).compile();
      service = moduleRef.get(ContactRequestsService);
    });

    it('stores the request with a CT reference and returns only received', async () => {
      const { dto } = await errorsFor(VALID_BODY);
      await expect(service.create(dto)).resolves.toEqual({ received: true });
      expect(query).toHaveBeenCalledWith(
        "SELECT nextval('contact_requests_reference_seq') AS sequence",
      );
      const [saved] = insert.mock.calls[0] as [Record<string, unknown>];
      expect(saved).toMatchObject({
        referenceNumber: 'CT-0007',
        email: 'maria@example.com',
      });
      expect(saved).not.toHaveProperty('privacyAccepted');
      expect(saved).not.toHaveProperty('website');
    });

    it('answers success without saving when the honeypot is filled', async () => {
      const { dto } = await errorsFor({ ...VALID_BODY, website: 'spam.com' });
      await expect(service.create(dto)).resolves.toEqual({ received: true });
      expect(insert).not.toHaveBeenCalled();
      expect(query).not.toHaveBeenCalled();
    });

    it('filters, searches, sorts and maps the admin list', async () => {
      const queryDto = plainToInstance(AdminContactRequestsQueryDto, {
        search: 'CT-0007',
        status: ContactRequestStatus.PENDING,
        subject: ContactSubject.OTHER,
        sort: AdminContactRequestsSort.REFERENCE,
        dir: 'desc',
        page: 1,
        limit: 10,
      });
      const page = await service.findForAdmin(queryDto);
      const args = (method: string) =>
        calls.filter(([name]) => name === method).map(([, a]) => a);

      expect(args('andWhere').slice(1)).toEqual([
        ['request.status = :status', { status: ContactRequestStatus.PENDING }],
        ['request.subject = :subject', { subject: ContactSubject.OTHER }],
      ]);
      expect(args('andWhere')[0][1]).toEqual({ search: '%CT-0007%' });
      expect(args('addSelect')[0]).toEqual([
        "CAST(split_part(request.referenceNumber, '-', 2) AS integer)",
        'sort_key',
      ]);
      expect(args('orderBy')).toEqual([['sort_key', 'DESC']]);
      expect(page.items).toEqual([
        {
          id: 'r1',
          referenceNumber: 'CT-0007',
          senderName: 'Maria',
          email: 'maria@example.com',
          subject: ContactSubject.OTHER,
          status: ContactRequestStatus.PENDING,
          messageExcerpt: 'x'.repeat(MESSAGE_EXCERPT_LENGTH),
          createdAt: new Date('2026-01-01T00:00:00Z'),
        },
      ]);
    });
  });
});
