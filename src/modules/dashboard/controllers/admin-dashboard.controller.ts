import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { User } from '../../users/entities/user.entity';
import { ALL_USER_ROLES } from '../../users/enums/user-role.enum';
import { DashboardService } from '../dashboard.service';
import { DashboardDto } from '../dto/dashboard.dto';

@ApiTags('admin-dashboard')
@Roles(...ALL_USER_ROLES)
@Controller('admin/dashboard')
export class AdminDashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  @ApiOperation({
    summary: 'Returns the back-office dashboard summary',
    description:
      'Available to any authenticated role. Each section is included only for the roles allowed to see it and omitted otherwise: catCounts (every role, counters only), cats (admin, cat_manager), adoptionRequests and contactRequests (admin, request_manager).',
  })
  @ApiOkResponse({ type: DashboardDto })
  getDashboard(@CurrentUser() user: User): Promise<DashboardDto> {
    return this.dashboardService.getDashboard(user.role);
  }
}
