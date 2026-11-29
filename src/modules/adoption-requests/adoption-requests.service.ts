import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'node:crypto';
import { Brackets, Not, Repository } from 'typeorm';
import { SortDirection } from '../../common/enums/sort-direction.enum';
import { SortOrder } from '../../common/types/sort-order.type';
import { toAdminPage } from '../../common/utils/admin-page';
import { escapeLike } from '../../common/utils/escape-like';
import { resolveSortOrder } from '../../common/utils/sort-order';
import { Cat } from '../cats/entities/cat.entity';
import { CatStatus } from '../cats/enums';
import { REFERENCE_NUMBER_SEQUENCE } from './constants/reference-number.constants';
import { AdminAdoptionRequestDetailDto } from './dto/admin/admin-adoption-request-detail.dto';
import { AdminAdoptionRequestsPageDto } from './dto/admin/admin-adoption-requests-page.dto';
import { AdminAdoptionRequestsQueryDto } from './dto/admin/admin-adoption-requests-query.dto';
import { UpdateAdoptionRequestDto } from './dto/admin/update-adoption-request.dto';
import { AdoptionRequestReceiptDto } from './dto/public/adoption-request-receipt.dto';
import { CreateAdoptionRequestDto } from './dto/public/create-adoption-request.dto';
import { AdoptionRequest } from './entities/adoption-request.entity';
import { AdminAdoptionRequestsSort } from './enums';
import {
  toAdminAdoptionRequestDetailDto,
  toAdminAdoptionRequestListItemDto,
} from './mappers/adoption-request.mapper';
import { formatReferenceNumber } from './utils/reference-number';

const ADMIN_ADOPTION_REQUESTS_ORDER: Record<
  AdminAdoptionRequestsSort,
  [string, SortOrder]
> = {
  [AdminAdoptionRequestsSort.CREATED_AT]: ['(request.createdAt)', 'ASC'],
  [AdminAdoptionRequestsSort.NAME]: [
    "lower(concat_ws(' ', request.firstName, request.lastName))",
    'ASC',
  ],
  [AdminAdoptionRequestsSort.STATUS]: [
    "CASE request.status WHEN 'pending' THEN 0 WHEN 'in_progress' THEN 1 WHEN 'accepted' THEN 2 WHEN 'rejected' THEN 3 ELSE 4 END",
    'ASC',
  ],
  [AdminAdoptionRequestsSort.CAT_NAME]: ['lower(cat.name)', 'ASC'],
  [AdminAdoptionRequestsSort.REFERENCE]: [
    "CAST(split_part(request.referenceNumber, '-', 2) AS integer)",
    'ASC',
  ],
};

@Injectable()
export class AdoptionRequestsService {
  constructor(
    @InjectRepository(AdoptionRequest)
    private readonly adoptionRequestsRepository: Repository<AdoptionRequest>,
    @InjectRepository(Cat)
    private readonly catsRepository: Repository<Cat>,
  ) {}

  async create(
    dto: CreateAdoptionRequestDto,
  ): Promise<AdoptionRequestReceiptDto> {
    const {
      website,
      catSlug,
      privacyAccepted: _privacyAccepted,
      otherAnimalsDetails,
      childrenDetails,
      willingToInstallProtections,
      ...fields
    } = dto;

    if (website) {
      return {
        referenceNumber: formatReferenceNumber(randomInt(1, 10000)),
      };
    }

    return this.adoptionRequestsRepository.manager.transaction(
      async (manager) => {
        const cat = await manager.getRepository(Cat).findOne({
          select: { id: true },
          where: { slug: catSlug, status: CatStatus.AVAILABLE },
          lock: { mode: 'pessimistic_read' },
        });

        if (!cat) {
          throw new NotFoundException(`Cat ${catSlug} not found`);
        }

        const [{ sequence }] = await manager.query<{ sequence: string }[]>(
          `SELECT nextval('${REFERENCE_NUMBER_SEQUENCE}') AS sequence`,
        );
        const referenceNumber = formatReferenceNumber(Number(sequence));

        await manager.getRepository(AdoptionRequest).insert({
          ...fields,
          referenceNumber,
          catId: cat.id,
          otherAnimalsDetails: fields.hasOtherAnimals
            ? (otherAnimalsDetails ?? null)
            : null,
          childrenDetails: fields.hasChildren
            ? (childrenDetails ?? null)
            : null,
          willingToInstallProtections: fields.hasWindowProtections
            ? null
            : (willingToInstallProtections ?? null),
          privacyAcceptedAt: () => 'now()',
        });

        return { referenceNumber };
      },
    );
  }

  async findForAdmin(
    query: AdminAdoptionRequestsQueryDto,
  ): Promise<AdminAdoptionRequestsPageDto> {
    const { search, status, catId, sort, dir, page, limit } = query;
    const [orderColumn, ascOrder] = ADMIN_ADOPTION_REQUESTS_ORDER[sort];
    const direction =
      dir ??
      (sort === AdminAdoptionRequestsSort.CREATED_AT
        ? SortDirection.DESC
        : SortDirection.ASC);
    const { order, tieOrder } = resolveSortOrder(ascOrder, direction);

    const qb = this.adoptionRequestsRepository
      .createQueryBuilder('request')
      .select([
        'request.id',
        'request.referenceNumber',
        'request.firstName',
        'request.lastName',
        'request.email',
        'request.phone',
        'request.status',
        'request.createdAt',
      ])
      .innerJoin('request.cat', 'cat')
      .addSelect(['cat.id', 'cat.name', 'cat.slug'])
      .addSelect(orderColumn, 'sort_key')
      .orderBy('sort_key', order)
      .addOrderBy('request.createdAt', tieOrder)
      .addOrderBy('request.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    if (search) {
      qb.andWhere(
        new Brackets((where) => {
          where
            .where(
              "concat_ws(' ', request.firstName, request.lastName) ILIKE :search",
            )
            .orWhere('request.email ILIKE :search')
            .orWhere('request.referenceNumber ILIKE :search')
            .orWhere('cat.name ILIKE :search');
        }),
        { search: `%${escapeLike(search)}%` },
      );
    }

    if (status) {
      qb.andWhere('request.status = :status', { status });
    }

    if (catId) {
      qb.andWhere('request.catId = :catId', { catId });
    }

    const [requests, total] = await qb.getManyAndCount();

    return toAdminPage(
      requests.map(toAdminAdoptionRequestListItemDto),
      total,
      query,
    );
  }

  async findOneForAdmin(id: string): Promise<AdminAdoptionRequestDetailDto> {
    const request = await this.adoptionRequestsRepository.findOne({
      where: { id },
      relations: { cat: true },
    });

    if (!request) {
      throw this.notFound(id);
    }

    const pairedCat = request.cat.adoptionGroupId
      ? await this.catsRepository.findOne({
          select: { id: true, name: true, slug: true },
          where: {
            adoptionGroupId: request.cat.adoptionGroupId,
            id: Not(request.cat.id),
          },
        })
      : null;

    return toAdminAdoptionRequestDetailDto(request, pairedCat);
  }

  async updateForAdmin(
    id: string,
    dto: UpdateAdoptionRequestDto,
  ): Promise<AdminAdoptionRequestDetailDto> {
    const request = await this.adoptionRequestsRepository.findOne({
      where: { id },
    });

    if (!request) {
      throw this.notFound(id);
    }

    Object.assign(request, dto);
    await this.adoptionRequestsRepository.save(request);

    return this.findOneForAdmin(id);
  }

  async deleteForAdmin(id: string): Promise<void> {
    const { affected } = await this.adoptionRequestsRepository.delete(id);

    if (!affected) {
      throw this.notFound(id);
    }
  }

  private notFound(id: string): NotFoundException {
    return new NotFoundException(`Adoption request ${id} not found`);
  }
}
