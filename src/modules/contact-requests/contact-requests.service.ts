import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SortDirection } from '../../common/enums/sort-direction.enum';
import { SortOrder } from '../../common/types/sort-order.type';
import { toAdminPage } from '../../common/utils/admin-page';
import {
  applyRequestSearch,
  fullNameSortExpression,
  referenceSortExpression,
} from '../../common/utils/request-search';
import { formatReferenceNumber } from '../../common/utils/reference-number';
import { resolveSortOrder } from '../../common/utils/sort-order';
import {
  REFERENCE_NUMBER_PREFIX,
  REFERENCE_NUMBER_SEQUENCE,
} from './constants/contact-request.constants';
import { AdminContactRequestDetailDto } from './dto/admin/admin-contact-request-detail.dto';
import { AdminContactRequestsPageDto } from './dto/admin/admin-contact-requests-page.dto';
import { AdminContactRequestsQueryDto } from './dto/admin/admin-contact-requests-query.dto';
import { UpdateContactRequestDto } from './dto/admin/update-contact-request.dto';
import { ContactRequestReceiptDto } from './dto/public/contact-request-receipt.dto';
import { CreateContactRequestDto } from './dto/public/create-contact-request.dto';
import { ContactRequest } from './entities/contact-request.entity';
import { AdminContactRequestsSort } from './enums';
import {
  toAdminContactRequestDetailDto,
  toAdminContactRequestListItemDto,
} from './mappers/contact-request.mapper';

const ADMIN_CONTACT_REQUESTS_ORDER: Record<
  AdminContactRequestsSort,
  [string, SortOrder]
> = {
  [AdminContactRequestsSort.CREATED_AT]: ['(request.createdAt)', 'ASC'],
  [AdminContactRequestsSort.NAME]: [fullNameSortExpression('request'), 'ASC'],
  [AdminContactRequestsSort.STATUS]: [
    "CASE request.status WHEN 'pending' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END",
    'ASC',
  ],
  [AdminContactRequestsSort.SUBJECT]: ['(request.subject::text)', 'ASC'],
  [AdminContactRequestsSort.REFERENCE]: [
    referenceSortExpression('request'),
    'ASC',
  ],
};

@Injectable()
export class ContactRequestsService {
  constructor(
    @InjectRepository(ContactRequest)
    private readonly contactRequestsRepository: Repository<ContactRequest>,
  ) {}

  async create(
    dto: CreateContactRequestDto,
  ): Promise<ContactRequestReceiptDto> {
    const { website, privacyAccepted: _privacyAccepted, ...fields } = dto;

    if (!website) {
      const [{ sequence }] = await this.contactRequestsRepository.query<
        { sequence: string }[]
      >(`SELECT nextval('${REFERENCE_NUMBER_SEQUENCE}') AS sequence`);
      await this.contactRequestsRepository.insert({
        ...fields,
        referenceNumber: formatReferenceNumber(
          REFERENCE_NUMBER_PREFIX,
          Number(sequence),
        ),
        privacyAcceptedAt: () => 'now()',
      });
    }

    return { received: true };
  }

  async findForAdmin(
    query: AdminContactRequestsQueryDto,
  ): Promise<AdminContactRequestsPageDto> {
    const { search, status, subject, sort, dir, page, limit } = query;
    const [orderColumn, ascOrder] = ADMIN_CONTACT_REQUESTS_ORDER[sort];
    const direction =
      dir ??
      (sort === AdminContactRequestsSort.CREATED_AT
        ? SortDirection.DESC
        : SortDirection.ASC);
    const { order, tieOrder } = resolveSortOrder(ascOrder, direction);

    const qb = this.contactRequestsRepository
      .createQueryBuilder('request')
      .select([
        'request.id',
        'request.referenceNumber',
        'request.firstName',
        'request.lastName',
        'request.email',
        'request.subject',
        'request.status',
        'request.message',
        'request.createdAt',
      ])
      .addSelect(orderColumn, 'sort_key')
      .orderBy('sort_key', order)
      .addOrderBy('request.createdAt', tieOrder)
      .addOrderBy('request.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    applyRequestSearch(qb, 'request', search);

    if (status) {
      qb.andWhere('request.status = :status', { status });
    }

    if (subject) {
      qb.andWhere('request.subject = :subject', { subject });
    }

    const [requests, total] = await qb.getManyAndCount();

    return toAdminPage(
      requests.map(toAdminContactRequestListItemDto),
      total,
      query,
    );
  }

  async findOneForAdmin(id: string): Promise<AdminContactRequestDetailDto> {
    const request = await this.contactRequestsRepository.findOne({
      where: { id },
    });

    if (!request) {
      throw this.notFound(id);
    }

    return toAdminContactRequestDetailDto(request);
  }

  async updateForAdmin(
    id: string,
    dto: UpdateContactRequestDto,
  ): Promise<AdminContactRequestDetailDto> {
    const request = await this.contactRequestsRepository.findOne({
      where: { id },
    });

    if (!request) {
      throw this.notFound(id);
    }

    Object.assign(request, dto);
    await this.contactRequestsRepository.save(request);

    return this.findOneForAdmin(id);
  }

  async deleteForAdmin(id: string): Promise<void> {
    const { affected } = await this.contactRequestsRepository.delete(id);

    if (!affected) {
      throw this.notFound(id);
    }
  }

  private notFound(id: string): NotFoundException {
    return new NotFoundException(`Contact request ${id} not found`);
  }
}
