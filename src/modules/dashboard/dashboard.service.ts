import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AdoptionRequest } from '../adoption-requests/entities/adoption-request.entity';
import { AdoptionRequestStatus } from '../adoption-requests/enums';
import { CatsService } from '../cats/cats.service';
import { Cat } from '../cats/entities/cat.entity';
import { CatStatus } from '../cats/enums';
import { ContactRequest } from '../contact-requests/entities/contact-request.entity';
import { ContactRequestStatus } from '../contact-requests/enums';
import { UserRole } from '../users/enums/user-role.enum';
import {
  DASHBOARD_LIST_LIMIT,
  DASHBOARD_SECTION_ROLES,
  DashboardSection,
} from './constants/dashboard.constants';
import {
  DashboardAdoptionRequestsDto,
  DashboardCatCountsDto,
  DashboardCatsDto,
  DashboardContactRequestsDto,
  DashboardDto,
} from './dto/dashboard.dto';
import {
  toDashboardAdoptionRequestDto,
  toDashboardContactRequestDto,
  toFeaturedCatDto,
  toUrgentCatDto,
} from './mappers/dashboard.mapper';

type SectionLoaders = {
  [K in DashboardSection]: () => Promise<NonNullable<DashboardDto[K]>>;
};

@Injectable()
export class DashboardService {
  private readonly loaders: SectionLoaders = {
    catCounts: () => this.countCats(),
    cats: () => this.getCats(),
    adoptionRequests: () => this.getAdoptionRequests(),
    contactRequests: () => this.getContactRequests(),
  };

  constructor(
    private readonly catsService: CatsService,
    @InjectRepository(Cat) private readonly catsRepository: Repository<Cat>,
    @InjectRepository(AdoptionRequest)
    private readonly adoptionRequestsRepository: Repository<AdoptionRequest>,
    @InjectRepository(ContactRequest)
    private readonly contactRequestsRepository: Repository<ContactRequest>,
  ) {}

  async getDashboard(role: UserRole): Promise<DashboardDto> {
    const sections = (
      Object.keys(DASHBOARD_SECTION_ROLES) as DashboardSection[]
    ).filter((section) =>
      (DASHBOARD_SECTION_ROLES[section] as readonly UserRole[]).includes(role),
    );
    const entries = await Promise.all(
      sections.map(async (section) => [section, await this.loaders[section]()]),
    );
    return Object.fromEntries(entries) as DashboardDto;
  }

  private async getCats(): Promise<DashboardCatsDto> {
    const [featured, urgent] = await Promise.all([
      this.catsService.findHomeFeatured(),
      this.findUrgentCats(),
    ]);
    return {
      featuredCats: featured.map(toFeaturedCatDto),
      urgentCats: urgent.map(toUrgentCatDto),
    };
  }

  private async countCats(): Promise<DashboardCatCountsDto> {
    const row = await this.catsRepository
      .createQueryBuilder('cat')
      .select('COUNT(*) FILTER (WHERE cat.status = :available)', 'available')
      .addSelect('COUNT(*) FILTER (WHERE cat.status = :inFoster)', 'fostered')
      .addSelect('COUNT(*) FILTER (WHERE cat.status = :reserved)', 'reserved')
      .addSelect('COUNT(*) FILTER (WHERE cat.status = :adopted)', 'adopted')
      .addSelect(
        'COUNT(*) FILTER (WHERE cat.isUrgent AND cat.status <> :adopted)',
        'urgent',
      )
      .setParameters({
        available: CatStatus.AVAILABLE,
        inFoster: CatStatus.IN_FOSTER,
        reserved: CatStatus.RESERVED,
        adopted: CatStatus.ADOPTED,
      })
      .getRawOne<Record<keyof DashboardCatCountsDto, string>>();
    return {
      available: Number(row?.available ?? 0),
      fostered: Number(row?.fostered ?? 0),
      reserved: Number(row?.reserved ?? 0),
      adopted: Number(row?.adopted ?? 0),
      urgent: Number(row?.urgent ?? 0),
    };
  }

  private findUrgentCats(): Promise<Cat[]> {
    return this.catsRepository
      .createQueryBuilder('cat')
      .select(['cat.id', 'cat.name', 'cat.status'])
      .leftJoin('cat.images', 'cover', 'cover.displayOrder = 1')
      .addSelect([
        'cover.id',
        'cover.imageUrl',
        'cover.imageBase',
        'cover.altText',
      ])
      .where('cat.isUrgent = true')
      .andWhere('cat.status <> :adopted', { adopted: CatStatus.ADOPTED })
      .orderBy('cat.entryDate', 'ASC')
      .addOrderBy('cat.createdAt', 'ASC')
      .addOrderBy('cat.id', 'ASC')
      .limit(DASHBOARD_LIST_LIMIT)
      .getMany();
  }

  private async getAdoptionRequests(): Promise<DashboardAdoptionRequestsDto> {
    const where = { status: AdoptionRequestStatus.PENDING };
    const [pendingCount, recent] = await Promise.all([
      this.adoptionRequestsRepository.countBy(where),
      this.adoptionRequestsRepository.find({
        select: {
          id: true,
          referenceNumber: true,
          firstName: true,
          lastName: true,
          createdAt: true,
          cat: { id: true, name: true },
        },
        relations: { cat: true },
        where,
        order: { createdAt: 'DESC', id: 'DESC' },
        take: DASHBOARD_LIST_LIMIT,
      }),
    ]);
    return {
      pendingCount,
      recentPending: recent.map(toDashboardAdoptionRequestDto),
    };
  }

  private async getContactRequests(): Promise<DashboardContactRequestsDto> {
    const where = { status: ContactRequestStatus.PENDING };
    const [pendingCount, recent] = await Promise.all([
      this.contactRequestsRepository.countBy(where),
      this.contactRequestsRepository.find({
        select: {
          id: true,
          referenceNumber: true,
          firstName: true,
          lastName: true,
          subject: true,
          createdAt: true,
        },
        where,
        order: { createdAt: 'DESC', id: 'DESC' },
        take: DASHBOARD_LIST_LIMIT,
      }),
    ]);
    return {
      pendingCount,
      recentPending: recent.map(toDashboardContactRequestDto),
    };
  }
}
