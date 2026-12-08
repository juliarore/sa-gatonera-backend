import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { Brackets, EntityManager, In, IsNull, Not, Repository } from 'typeorm';
import { AdoptionRequest } from '../adoption-requests/entities/adoption-request.entity';
import { Characteristic } from '../characteristics/entities/characteristic.entity';
import { CatImage } from '../cat-images/entities/cat-image.entity';
import { Cat } from './entities/cat.entity';
import { AdminCatDetailDto } from './dto/admin/admin-cat-detail.dto';
import { AdoptionGroupMateDto } from './dto/admin/adoption-group-mate.dto';
import { AdminCatsPageDto } from './dto/admin/admin-cats-page.dto';
import { AdminCatsQueryDto } from './dto/admin/admin-cats-query.dto';
import { CreateCatDto } from './dto/admin/create-cat.dto';
import { FeaturedSummaryDto } from './dto/admin/featured-summary.dto';
import { PublicCatDetailDto } from './dto/public/public-cat-detail.dto';
import { PublicCatDto, PublicCatsPageDto } from './dto/public/public-cat.dto';
import { PublicCatsPageQueryDto } from './dto/public/public-cats-page-query.dto';
import {
  CatRecommendationsDto,
  CatRecommendationsRequestDto,
} from './dto/public/cat-recommendations.dto';
import { UpdateCatDto } from './dto/admin/update-cat.dto';
import {
  AdminCatsSort,
  AgeGroup,
  CatErrorCode,
  CatStatus,
  Compatibility,
  CompatibleWith,
  PublicCatsSort,
} from './enums';
import { getAdoptionFee } from './utils/adoption-fee';
import { getAgeGroup, getBirthDateRange } from './utils/age-group';
import { getAgeLabel } from './utils/age-label';
import { recommendCats } from './utils/recommendations';
import { toCatImageDto } from '../cat-images/mappers/cat-image.mapper';
import { toCatCharacteristicDtos } from './mappers/cat-characteristics.mapper';
import { coded } from '../../common/errors/coded-exception';
import { SortDirection } from '../../common/enums/sort-direction.enum';
import { SortOrder } from '../../common/types/sort-order.type';
import { toAdminPage } from '../../common/utils/admin-page';
import { escapeLike } from '../../common/utils/escape-like';
import { resolveSortOrder } from '../../common/utils/sort-order';
import {
  toPublicCatDetailDto,
  toPublicCatDto,
  toPublicPairedCatDto,
} from './mappers/public-cat.mapper';
import { slugify } from './utils/slug';
import { CAT_UPLOADS_DIR } from '../cat-images/constants/image-storage.constants';
import {
  FEATURED_CATS_FILTER,
  MAX_FEATURED_CATS,
} from './constants/featured-cats.constants';

const TIE_BREAK: Record<string, SortOrder> = {
  'cat.createdAt': 'ASC',
  'cat.id': 'ASC',
};

const PUBLIC_CATS_ORDER: Record<PublicCatsSort, Record<string, SortOrder>> = {
  [PublicCatsSort.OLDEST]: { 'cat.entryDate': 'ASC', ...TIE_BREAK },
  [PublicCatsSort.RECENT]: {
    'cat.entryDate': 'DESC',
    'cat.createdAt': 'DESC',
    'cat.id': 'ASC',
  },
  [PublicCatsSort.URGENT]: {
    'cat.isUrgent': 'DESC',
    'cat.entryDate': 'ASC',
    ...TIE_BREAK,
  },
  [PublicCatsSort.AGE_ASC]: { 'cat.birthDate': 'DESC', ...TIE_BREAK },
  [PublicCatsSort.AGE_DESC]: { 'cat.birthDate': 'ASC', ...TIE_BREAK },
  [PublicCatsSort.NAME]: { 'cat.name': 'ASC', ...TIE_BREAK },
  [PublicCatsSort.NAME_DESC]: { 'cat.name': 'DESC', ...TIE_BREAK },
};

const ADMIN_CATS_ORDER: Record<AdminCatsSort, [string, SortOrder]> = {
  [AdminCatsSort.ENTRY_DATE]: ['(cat.entryDate)', 'ASC'],
  [AdminCatsSort.NAME]: ['(cat.name)', 'ASC'],
  [AdminCatsSort.AGE]: ['(cat.birthDate)', 'DESC'],
  [AdminCatsSort.STATUS]: [
    "CASE cat.status WHEN 'available' THEN 0 WHEN 'in_foster' THEN 1 WHEN 'reserved' THEN 2 ELSE 3 END",
    'ASC',
  ],
  [AdminCatsSort.VISIBILITY]: [
    "CASE cat.status WHEN 'available' THEN 0 ELSE 1 END",
    'ASC',
  ],
};

const COMPATIBILITY_COLUMNS: Record<CompatibleWith, string> = {
  [CompatibleWith.CATS]: 'cat.compatibleWithCats',
  [CompatibleWith.DOGS]: 'cat.compatibleWithDogs',
  [CompatibleWith.CHILDREN]: 'cat.compatibleWithChildren',
};

const ACCENTED = 'àáâäèéêëìíîïòóôöùúûüçñ';
const UNACCENTED = 'aaaaeeeeiiiioooouuuucn';

function birthDateCondition(
  group: AgeGroup,
  key = '',
): [string, Record<string, string>] {
  const { after, onOrBefore } = getBirthDateRange(group);
  const conditions: string[] = [];
  const params: Record<string, string> = {};
  if (after) {
    conditions.push(`cat.birthDate > :after${key}`);
    params[`after${key}`] = after;
  }
  if (onOrBefore) {
    conditions.push(`cat.birthDate <= :onOrBefore${key}`);
    params[`onOrBefore${key}`] = onOrBefore;
  }
  return [conditions.join(' AND '), params];
}

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

const FEATURED_FILL_ORDER: Record<string, SortOrder> = {
  'cat.isUrgent': 'DESC',
  'cat.entryDate': 'ASC',
  'cat.createdAt': 'ASC',
  'cat.id': 'ASC',
};

@Injectable()
export class CatsService {
  constructor(
    @InjectRepository(Cat)
    private readonly catsRepository: Repository<Cat>,
  ) {}

  async findPublicPage(
    query: PublicCatsPageQueryDto,
  ): Promise<PublicCatsPageDto> {
    const {
      page,
      pageSize,
      sort,
      gender,
      ageGroup,
      compatible,
      traits,
      urgent,
      joint,
      search,
    } = query;
    const qb = this.createPublicCatsQuery();

    if (gender?.length) {
      qb.andWhere('cat.gender IN (:...gender)', { gender });
    }

    if (ageGroup?.length) {
      qb.andWhere(
        new Brackets((groups) => {
          ageGroup.forEach((group, index) => {
            groups.orWhere(...birthDateCondition(group, String(index)));
          });
        }),
      );
    }

    compatible?.forEach((target) => {
      qb.andWhere(`${COMPATIBILITY_COLUMNS[target]} = :compatible`, {
        compatible: Compatibility.YES,
      });
    });

    if (traits?.length) {
      await this.assertCharacteristicCodesExist(traits);
      qb.andWhere(
        `EXISTS (SELECT 1 FROM cat_characteristics cc JOIN characteristics c ON c.id = cc.characteristic_id WHERE cc.cat_id = cat.id AND c.code IN (:...traits))`,
        { traits },
      );
    }

    if (urgent === 'true') {
      qb.andWhere('cat.isUrgent = true');
    }

    if (joint === 'true') {
      qb.andWhere('cat.adoptionGroupId IS NOT NULL');
    }

    if (search) {
      qb.andWhere(
        `translate(lower(cat.name), :accented, :unaccented) LIKE :search`,
        {
          accented: ACCENTED,
          unaccented: UNACCENTED,
          search: `%${escapeLike(normalizeSearch(search))}%`,
        },
      );
    }

    const [cats, total] = await qb
      .orderBy(PUBLIC_CATS_ORDER[sort])
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return {
      items: cats.map(toPublicCatDto),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async findRecommendations(
    preferences: CatRecommendationsRequestDto,
  ): Promise<CatRecommendationsDto> {
    const { age, gender, characteristics, activityLevel } = preferences;

    // Sense cap d'aquestes no hi ha res amb què puntuar els gats.
    if (!age && !gender && !characteristics?.length && !activityLevel) {
      throw coded(
        BadRequestException,
        'Provide at least one of these preferences: age, gender, characteristics, activityLevel.',
        CatErrorCode.NO_SCORABLE_PREFERENCES,
      );
    }

    // Un codi mal escrit abaixaria totes les puntuacions sense avisar; per això es notifica.
    if (characteristics?.length) {
      await this.assertCharacteristicCodesExist(characteristics);
    }

    // Només es poden adoptar els gats disponibles. Es carreguen tots perquè una
    // parella només és vàlida si els dos gats són a la llista.
    const availableCats = await this.createPublicCatsQuery().getMany();

    return {
      items: recommendCats(availableCats, preferences).map(
        ({ cat, pairedCat, score, reasons }) => ({
          cat: toPublicCatDto(cat),
          pairedCat: pairedCat && toPublicPairedCatDto(pairedCat),
          score: Math.round(score),
          reasons,
        }),
      ),
    };
  }

  async findPublicFeatured(): Promise<PublicCatDto[]> {
    return (await this.findHomeFeatured()).map(toPublicCatDto);
  }

  async findHomeFeatured(): Promise<Cat[]> {
    const featured = await this.createPublicCatsQuery()
      .andWhere('cat.isFeatured = true')
      .orderBy(FEATURED_FILL_ORDER)
      .take(MAX_FEATURED_CATS)
      .getMany();

    const missing = MAX_FEATURED_CATS - featured.length;
    const fillers =
      missing > 0
        ? await this.createPublicCatsQuery()
            .andWhere(
              featured.length > 0 ? 'cat.id NOT IN (:...featuredIds)' : '1 = 1',
              { featuredIds: featured.map(({ id }) => id) },
            )
            .orderBy(FEATURED_FILL_ORDER)
            .take(missing)
            .getMany()
        : [];

    return [...featured, ...fillers];
  }

  async findPublicBySlug(slug: string): Promise<PublicCatDetailDto> {
    const cat = await this.catsRepository
      .createQueryBuilder('cat')
      .leftJoinAndSelect('cat.characteristics', 'characteristic')
      .leftJoinAndSelect('cat.images', 'image')
      .where('cat.slug = :slug', { slug })
      .andWhere('cat.status = :status', { status: CatStatus.AVAILABLE })
      .orderBy('image.displayOrder', 'ASC')
      .getOne();

    if (!cat) {
      throw new NotFoundException(`Cat ${slug} not found`);
    }

    const pairedCat = cat.adoptionGroupId
      ? await this.createPublicCatsQuery()
          .andWhere('cat.adoptionGroupId = :groupId', {
            groupId: cat.adoptionGroupId,
          })
          .andWhere('cat.id != :id', { id: cat.id })
          .getOne()
      : null;

    return toPublicCatDetailDto(cat, pairedCat);
  }

  async findForAdmin(query: AdminCatsQueryDto): Promise<AdminCatsPageDto> {
    const {
      search,
      status,
      ageGroup,
      isUrgent,
      isFeatured,
      sort,
      dir,
      page,
      limit,
    } = query;
    const [orderColumn, ascOrder] = ADMIN_CATS_ORDER[sort];
    const direction =
      dir ??
      (sort === AdminCatsSort.ENTRY_DATE
        ? SortDirection.DESC
        : SortDirection.ASC);
    const { order, tieOrder } = resolveSortOrder(ascOrder, direction);

    const qb = this.catsRepository
      .createQueryBuilder('cat')
      .select([
        'cat.id',
        'cat.name',
        'cat.slug',
        'cat.gender',
        'cat.birthDate',
        'cat.birthDateIsEstimated',
        'cat.status',
        'cat.isUrgent',
        'cat.isFeatured',
        'cat.entryDate',
        'cat.createdAt',
      ])
      .leftJoin('cat.images', 'cover', 'cover.displayOrder = 1')
      .addSelect(['cover.id', 'cover.imageUrl', 'cover.altText'])
      .addSelect(orderColumn, 'sort_key')
      .orderBy('sort_key', order)
      .addOrderBy('cat.createdAt', tieOrder)
      .addOrderBy('cat.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    if (search) {
      qb.andWhere('cat.name ILIKE :search', {
        search: `%${escapeLike(search)}%`,
      });
    }

    if (status) {
      qb.andWhere('cat.status = :status', { status });
    }

    if (isUrgent === 'true') {
      qb.andWhere('cat.isUrgent = true');
    }

    if (isFeatured === 'true') {
      qb.andWhere('cat.isFeatured = true');
    }

    if (ageGroup) {
      qb.andWhere(...birthDateCondition(ageGroup));
    }

    const [cats, total] = await qb.getManyAndCount();

    return toAdminPage(
      cats.map((cat) => ({
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        gender: cat.gender,
        birthDate: cat.birthDate,
        status: cat.status,
        isUrgent: cat.isUrgent,
        isFeatured: cat.isFeatured,
        entryDate: cat.entryDate,
        ageLabel: getAgeLabel(cat.birthDate, cat.birthDateIsEstimated),
        ageGroup: getAgeGroup(cat.birthDate),
        isVisible: cat.status === CatStatus.AVAILABLE,
        coverImageUrl: cat.images[0]?.imageUrl ?? null,
        coverImageAlt: cat.images[0]?.altText ?? null,
      })),
      total,
      query,
    );
  }

  async findOneForAdmin(id: string): Promise<AdminCatDetailDto> {
    const cat = await this.catsRepository.findOne({
      where: { id },
      relations: { characteristics: true, images: true },
      order: { images: { displayOrder: 'ASC' } },
    });

    if (!cat) {
      throw new NotFoundException(`Cat ${id} not found`);
    }

    const adoptionGroupMates = cat.adoptionGroupId
      ? await this.catsRepository.find({
          select: { id: true, name: true },
          where: { adoptionGroupId: cat.adoptionGroupId, id: Not(cat.id) },
          order: { name: 'ASC' },
        })
      : [];

    const characteristics = toCatCharacteristicDtos(
      cat.gender,
      cat.characteristics,
    );

    return {
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      gender: cat.gender,
      story: cat.story,
      entryDate: cat.entryDate,
      healthStatus: cat.healthStatus,
      specialNeeds: cat.specialNeeds,
      birthDate: cat.birthDate,
      birthDateIsEstimated: cat.birthDateIsEstimated,
      vaccinated: cat.vaccinated,
      sterilized: cat.sterilized,
      compatibleWithCats: cat.compatibleWithCats,
      compatibleWithDogs: cat.compatibleWithDogs,
      compatibleWithChildren: cat.compatibleWithChildren,
      activityLevel: cat.activityLevel,
      status: cat.status,
      isFeatured: cat.isFeatured,
      isUrgent: cat.isUrgent,
      adoptionGroupId: cat.adoptionGroupId,
      createdAt: cat.createdAt,
      updatedAt: cat.updatedAt,
      adoptionFee: getAdoptionFee(cat),
      ageLabel: getAgeLabel(cat.birthDate, cat.birthDateIsEstimated),
      ageGroup: getAgeGroup(cat.birthDate),
      isVisible: cat.status === CatStatus.AVAILABLE,
      adoptionGroupMates: adoptionGroupMates.map(({ id, name }) => ({
        id,
        name,
      })),
      characteristics,
      images: cat.images.map(toCatImageDto),
    };
  }

  async createForAdmin(dto: CreateCatDto): Promise<AdminCatDetailDto> {
    const id = await this.catsRepository.manager.transaction(
      async (manager) => {
        const cats = manager.getRepository(Cat);
        const {
          characteristicIds,
          pairedCatId,
          status,
          isFeatured,
          isUrgent,
          ...fields
        } = dto;

        await this.assertFeaturedAllowed(cats, {
          isFeatured: isFeatured ?? false,
          status: status ?? CatStatus.AVAILABLE,
        });

        const characteristics = await this.findCharacteristics(
          manager,
          characteristicIds,
        );
        const cat = await cats.save(
          cats.create({
            ...fields,
            slug: await this.generateSlug(cats, fields.name),
            status: status ?? CatStatus.AVAILABLE,
            isFeatured: isFeatured ?? false,
            isUrgent: isUrgent ?? false,
            characteristics,
          }),
        );

        if (pairedCatId) {
          await this.updatePairing(cats, cat, pairedCatId);
          await cats.save(cat);
        }

        return cat.id;
      },
    );

    return this.findOneForAdmin(id);
  }

  async updateForAdmin(
    id: string,
    dto: UpdateCatDto,
  ): Promise<AdminCatDetailDto> {
    await this.catsRepository.manager.transaction(async (manager) => {
      const cats = manager.getRepository(Cat);
      const cat = await cats.findOne({ where: { id } });

      if (!cat) {
        throw new NotFoundException(`Cat ${id} not found`);
      }

      const { characteristicIds, pairedCatId, ...fields } = dto;
      const wasCounted = cat.isFeatured && cat.status === CatStatus.AVAILABLE;
      const status = fields.status ?? cat.status;
      const isFeatured =
        fields.isFeatured ??
        (fields.status !== undefined && status !== CatStatus.AVAILABLE
          ? false
          : cat.isFeatured);

      if (fields.isFeatured !== undefined || fields.status !== undefined) {
        await this.assertFeaturedAllowed(
          cats,
          { isFeatured, status },
          id,
          wasCounted,
        );
      }

      Object.assign(cat, fields, { isFeatured });

      if (characteristicIds !== undefined) {
        cat.characteristics = await this.findCharacteristics(
          manager,
          characteristicIds,
        );
      }

      if (pairedCatId !== undefined) {
        await this.updatePairing(cats, cat, pairedCatId);
      }

      await cats.save(cat);
    });

    return this.findOneForAdmin(id);
  }

  async deleteForAdmin(id: string): Promise<void> {
    const imageUrls = await this.catsRepository.manager.transaction(
      async (manager) => {
        const cats = manager.getRepository(Cat);
        const cat = await cats.findOne({
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });

        if (!cat) {
          throw new NotFoundException(`Cat ${id} not found`);
        }

        const hasAdoptionRequests = await manager
          .getRepository(AdoptionRequest)
          .existsBy({ catId: id });

        if (hasAdoptionRequests) {
          throw coded(
            ConflictException,
            `${cat.name} cannot be deleted because it has adoption requests. Change its status instead.`,
            CatErrorCode.CAT_HAS_ADOPTION_REQUESTS,
          );
        }

        const images = await manager
          .getRepository(CatImage)
          .find({ select: { imageUrl: true }, where: { catId: id } });

        await this.releaseGroup(cats, cat);
        await cats.delete(id);

        return images.map(({ imageUrl }) => imageUrl);
      },
    );

    await Promise.all(
      imageUrls.map((imageUrl) =>
        rm(join(CAT_UPLOADS_DIR, basename(imageUrl)), { force: true }),
      ),
    );
  }

  async findPairedCatOptions(catId?: string): Promise<AdoptionGroupMateDto[]> {
    const cat = catId
      ? await this.catsRepository.findOne({ where: { id: catId } })
      : null;

    if (catId && !cat) {
      throw new NotFoundException(`Cat ${catId} not found`);
    }

    const candidate = {
      status: Not(CatStatus.ADOPTED),
      ...(catId && { id: Not(catId) }),
    };

    return this.catsRepository.find({
      select: { id: true, name: true },
      where: [
        { ...candidate, adoptionGroupId: IsNull() },
        { ...candidate, adoptionGroupId: cat?.adoptionGroupId ?? IsNull() },
      ],
      order: { name: 'ASC' },
    });
  }

  async getFeaturedSummary(): Promise<FeaturedSummaryDto> {
    return {
      count: await this.countFeatured(this.catsRepository),
      max: MAX_FEATURED_CATS,
    };
  }

  private createPublicCatsQuery() {
    return this.catsRepository
      .createQueryBuilder('cat')
      .leftJoinAndSelect('cat.characteristics', 'characteristic')
      .leftJoinAndSelect('cat.images', 'cover', 'cover.displayOrder = 1')
      .where('cat.status = :status', { status: CatStatus.AVAILABLE });
  }

  private async assertFeaturedAllowed(
    cats: Repository<Cat>,
    cat: Pick<Cat, 'isFeatured' | 'status'>,
    exceptId?: string,
    alreadyCounted = false,
  ): Promise<void> {
    if (!cat.isFeatured) {
      return;
    }

    if (cat.status !== CatStatus.AVAILABLE) {
      throw coded(
        ConflictException,
        'Only cats that are available for adoption can be featured.',
        CatErrorCode.FEATURED_NOT_AVAILABLE,
      );
    }

    if (!alreadyCounted) {
      await this.assertFeaturedLimit(cats, exceptId);
    }
  }

  private async assertFeaturedLimit(
    cats: Repository<Cat>,
    exceptId?: string,
  ): Promise<void> {
    if ((await this.countFeatured(cats, exceptId)) >= MAX_FEATURED_CATS) {
      throw coded(
        ConflictException,
        `Only ${MAX_FEATURED_CATS} cats can be featured on the home page. Remove one before adding another.`,
        CatErrorCode.FEATURED_LIMIT_REACHED,
      );
    }
  }

  private countFeatured(
    cats: Repository<Cat>,
    exceptId?: string,
  ): Promise<number> {
    return cats.countBy({
      ...FEATURED_CATS_FILTER,
      ...(exceptId && { id: Not(exceptId) }),
    });
  }

  private async findCharacteristics(
    manager: EntityManager,
    characteristicIds: string[],
  ): Promise<Characteristic[]> {
    const characteristics = await manager
      .getRepository(Characteristic)
      .findBy({ id: In(characteristicIds) });
    const foundIds = new Set(characteristics.map(({ id }) => id));
    const missingIds = characteristicIds.filter((id) => !foundIds.has(id));

    if (missingIds.length > 0) {
      throw coded(
        BadRequestException,
        `Unknown characteristic ids: ${missingIds.join(', ')}`,
        CatErrorCode.UNKNOWN_CHARACTERISTICS,
      );
    }

    return characteristics;
  }

  private async assertCharacteristicCodesExist(codes: string[]): Promise<void> {
    const found = await this.catsRepository.manager
      .getRepository(Characteristic)
      .findBy({ code: In(codes) });
    const foundCodes = new Set(found.map(({ code }) => code));
    const missingCodes = codes.filter((code) => !foundCodes.has(code));

    if (missingCodes.length > 0) {
      throw coded(
        BadRequestException,
        `Unknown characteristic codes: ${missingCodes.join(', ')}`,
        CatErrorCode.UNKNOWN_CHARACTERISTICS,
      );
    }
  }

  private async generateSlug(
    cats: Repository<Cat>,
    name: string,
  ): Promise<string> {
    const base = slugify(name);
    let slug = base;

    for (let suffix = 2; await cats.existsBy({ slug }); suffix++) {
      slug = `${base}-${suffix}`;
    }

    return slug;
  }

  private async updatePairing(
    cats: Repository<Cat>,
    cat: Cat,
    pairedCatId: string | null,
  ): Promise<void> {
    if (pairedCatId === null) {
      await this.releaseGroup(cats, cat);
      return;
    }

    const partnerId = pairedCatId.toLowerCase();

    if (partnerId === cat.id) {
      throw coded(
        BadRequestException,
        'A cat cannot be paired with itself',
        CatErrorCode.PAIRED_CAT_SELF,
      );
    }

    const partner = await cats.findOne({ where: { id: partnerId } });

    if (!partner) {
      throw coded(
        NotFoundException,
        `Cat ${partnerId} not found`,
        CatErrorCode.PAIRED_CAT_NOT_FOUND,
      );
    }

    if (partner.status === CatStatus.ADOPTED) {
      throw coded(
        BadRequestException,
        `${partner.name} is already adopted`,
        CatErrorCode.PAIRED_CAT_ADOPTED,
      );
    }

    if (
      cat.adoptionGroupId &&
      partner.adoptionGroupId === cat.adoptionGroupId
    ) {
      return;
    }

    if (partner.adoptionGroupId) {
      const other = await cats.findOne({
        where: {
          adoptionGroupId: partner.adoptionGroupId,
          id: Not(partner.id),
        },
      });

      if (other) {
        throw coded(
          ConflictException,
          `${partner.name} already has a joint adoption with ${other.name}. Separate them first.`,
          CatErrorCode.PAIRED_CAT_TAKEN,
        );
      }
    }

    await this.releaseGroup(cats, cat);

    const adoptionGroupId = randomUUID();
    cat.adoptionGroupId = adoptionGroupId;
    partner.adoptionGroupId = adoptionGroupId;
    await cats.save(partner);
  }

  private async releaseGroup(cats: Repository<Cat>, cat: Cat): Promise<void> {
    if (!cat.adoptionGroupId) {
      return;
    }

    await cats.update(
      { adoptionGroupId: cat.adoptionGroupId, id: Not(cat.id) },
      { adoptionGroupId: null },
    );
    cat.adoptionGroupId = null;
  }
}
