import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Cat } from '../cats/entities/cat.entity';
import { CatStatus } from '../cats/enums';
import { AdoptionRequestsService } from './adoption-requests.service';
import { CreateAdoptionRequestDto } from './dto/public/create-adoption-request.dto';
import { AdoptionRequest } from './entities/adoption-request.entity';
import { ProtectionsWillingness } from './enums';

const VALID_BODY = {
  catSlug: 'nala',
  firstName: '  Maria ',
  lastName: 'Puig',
  email: '  Maria@Example.COM ',
  phone: '+34 600 123 456',
  postalCode: '07001',
  town: 'Palma',
  hasOtherAnimals: false,
  hasChildren: false,
  hasAllergies: false,
  familyAgrees: true,
  hasCatExperience: true,
  hasWindowProtections: true,
  privacyAccepted: true,
};

async function errorsFor(override: Record<string, unknown> = {}) {
  const dto = plainToInstance(CreateAdoptionRequestDto, {
    ...VALID_BODY,
    ...override,
  });
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { dto, properties: errors.map(({ property }) => property) };
}

describe('Adoption requests', () => {
  describe('CreateAdoptionRequestDto', () => {
    it('accepts a complete request and normalizes name and email', async () => {
      const { dto, properties } = await errorsFor();

      expect(properties).toEqual([]);
      expect(dto.firstName).toBe('Maria');
      expect(dto.email).toBe('maria@example.com');
    });

    it.each([
      ['privacy not accepted', { privacyAccepted: false }, 'privacyAccepted'],
      [
        'a postal code that is not 5 digits',
        { postalCode: '700' },
        'postalCode',
      ],
      ['a phone with too few digits', { phone: '600 123' }, 'phone'],
      ['a missing last name', { lastName: undefined }, 'lastName'],
      ['a yes/no answer sent as text', { familyAgrees: 'yes' }, 'familyAgrees'],
      ['a status chosen by the applicant', { status: 'accepted' }, 'status'],
    ])('rejects %s', async (_label, override, property) => {
      const { properties } = await errorsFor(override);

      expect(properties).toEqual([property]);
    });

    it.each([
      ['hasOtherAnimals', 'otherAnimalsDetails'],
      ['hasChildren', 'childrenDetails'],
    ])('requires details when %s is true', async (flag, field) => {
      const missing = await errorsFor({ [flag]: true });
      const blank = await errorsFor({ [flag]: true, [field]: '   ' });
      const filled = await errorsFor({ [flag]: true, [field]: 'One' });

      expect(missing.properties).toEqual([field]);
      expect(blank.properties).toEqual([field]);
      expect(filled.properties).toEqual([]);
    });

    it('requires the willingness to install protections when there are none', async () => {
      const { properties } = await errorsFor({ hasWindowProtections: false });

      expect(properties).toEqual(['willingToInstallProtections']);
    });

    it('rejects a willingness outside the allowed answers', async () => {
      const { properties } = await errorsFor({
        hasWindowProtections: false,
        willingToInstallProtections: 'maybe',
      });

      expect(properties).toEqual(['willingToInstallProtections']);
    });
  });

  describe('AdoptionRequestsService.create', () => {
    let service: AdoptionRequestsService;
    let cats: { id: string; slug: string; status: CatStatus }[];
    let insert: jest.Mock;
    let query: jest.Mock;

    beforeEach(() => {
      cats = [{ id: 'cat-1', slug: 'nala', status: CatStatus.AVAILABLE }];
      insert = jest.fn().mockResolvedValue(undefined);
      query = jest.fn().mockResolvedValue([{ sequence: '7' }]);
      const catRepository = {
        findOne: ({ where }: { where: Partial<Cat> }) =>
          Promise.resolve(
            cats.find((cat) =>
              Object.entries(where).every(
                ([key, value]) => cat[key as keyof typeof cat] === value,
              ),
            ) ?? null,
          ),
      };
      const manager = {
        query,
        getRepository: (entity: unknown) =>
          entity === Cat
            ? catRepository
            : entity === AdoptionRequest
              ? { insert }
              : undefined,
        transaction: <T>(work: (m: unknown) => Promise<T>) => work(manager),
      };
      service = new AdoptionRequestsService({ manager } as never, {} as never);
    });

    const create = async (override: Record<string, unknown> = {}) => {
      const { dto, properties } = await errorsFor(override);
      expect(properties).toEqual([]);
      return service.create(dto);
    };
    const stored = () => insert.mock.calls[0][0] as Record<string, unknown>;

    it('stores the request for the cat and returns its AD reference', async () => {
      await expect(create()).resolves.toEqual({ referenceNumber: 'AD-0007' });

      expect(stored()).toMatchObject({
        referenceNumber: 'AD-0007',
        catId: 'cat-1',
        email: 'maria@example.com',
      });
      expect(stored()).not.toHaveProperty('catSlug');
      expect(stored()).not.toHaveProperty('privacyAccepted');
      expect(stored()).not.toHaveProperty('website');
      expect(stored()).not.toHaveProperty('status');
    });

    it('records when privacy was accepted using the database clock', async () => {
      await create();

      const acceptedAt = stored().privacyAcceptedAt as () => string;
      expect(acceptedAt()).toBe('now()');
    });

    it.each([CatStatus.RESERVED, CatStatus.IN_FOSTER, CatStatus.ADOPTED])(
      'rejects a request for a cat that is %s',
      async (status) => {
        cats[0].status = status;

        await expect(create()).rejects.toBeInstanceOf(NotFoundException);
        expect(insert).not.toHaveBeenCalled();
        expect(query).not.toHaveBeenCalled();
      },
    );

    it('rejects a request for a cat that does not exist', async () => {
      await expect(create({ catSlug: 'ghost' })).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(insert).not.toHaveBeenCalled();
    });

    it('drops the details and willingness that do not apply', async () => {
      await create({
        otherAnimalsDetails: 'A dog',
        childrenDetails: 'Two',
        willingToInstallProtections: ProtectionsWillingness.NO,
      });

      expect(stored()).toMatchObject({
        otherAnimalsDetails: null,
        childrenDetails: null,
        willingToInstallProtections: null,
      });
    });

    it('keeps the conditional answers when they apply', async () => {
      await create({
        hasOtherAnimals: true,
        otherAnimalsDetails: 'A dog',
        hasChildren: true,
        childrenDetails: 'Two',
        hasWindowProtections: false,
        willingToInstallProtections: ProtectionsWillingness.WANTS_ADVICE,
      });

      expect(stored()).toMatchObject({
        otherAnimalsDetails: 'A dog',
        childrenDetails: 'Two',
        willingToInstallProtections: ProtectionsWillingness.WANTS_ADVICE,
      });
    });

    it('answers a filled honeypot with a reference without saving anything', async () => {
      const receipt = await create({ website: 'spam.com' });

      expect(receipt.referenceNumber).toMatch(/^AD-\d{4,}$/);
      expect(insert).not.toHaveBeenCalled();
      expect(query).not.toHaveBeenCalled();
    });
  });
});
