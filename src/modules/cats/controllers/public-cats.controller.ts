import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CharacteristicsService } from '../../characteristics/characteristics.service';
import { PublicCharacteristicDto } from '../../characteristics/dto/public-characteristic.dto';
import { CatsService } from '../cats.service';
import { PublicCatDetailDto } from '../dto/public/public-cat-detail.dto';
import { PublicCatDto, PublicCatsPageDto } from '../dto/public/public-cat.dto';
import { PublicCatsPageQueryDto } from '../dto/public/public-cats-page-query.dto';
import { Public } from '../../../common/decorators/public.decorator';
import { RateLimit } from '../../../common/decorators/rate-limit.decorator';
import { RECOMMENDATIONS_RATE_LIMIT } from '../../../common/constants/rate-limit.constants';
import {
  CatRecommendationsDto,
  CatRecommendationsRequestDto,
} from '../dto/public/cat-recommendations.dto';

@ApiTags('public cats')
@Public()
@Controller('cats')
export class PublicCatsController {
  constructor(
    private readonly catsService: CatsService,
    private readonly characteristicsService: CharacteristicsService,
  ) {}

  @Get('characteristics')
  @ApiOperation({
    summary:
      'Characteristics that can be used to filter the catalog, ordered by label.',
  })
  @ApiOkResponse({ type: [PublicCharacteristicDto] })
  findCharacteristics(): Promise<PublicCharacteristicDto[]> {
    return this.characteristicsService.findPublic();
  }

  @Get('featured')
  @ApiOperation({
    summary:
      'Exactly 3 available cats for the home page (fewer only if fewer are available): featured ones first, then urgent ones and the longest-waiting.',
  })
  @ApiOkResponse({ type: [PublicCatDto] })
  findFeatured(): Promise<PublicCatDto[]> {
    return this.catsService.findPublicFeatured();
  }

  @Get()
  @ApiOperation({
    summary: 'Paginated catalog of the cats available for adoption.',
  })
  @ApiOkResponse({ type: PublicCatsPageDto })
  findPage(@Query() query: PublicCatsPageQueryDto): Promise<PublicCatsPageDto> {
    return this.catsService.findPublicPage(query);
  }

  @Post('recommendations')
  @HttpCode(HttpStatus.OK)
  @RateLimit(RECOMMENDATIONS_RATE_LIMIT)
  @ApiOperation({
    summary: 'Up to 3 available cats that best match the adopter preferences.',
    description: [
      'needsCats, needsDogs and needsChildren are excluding: only cats marked "yes" remain.',
      'The score weighs age (20), gender (10), characteristics (40, proportional to the selected characteristics the cat has), activity level (30) and compatibility (30, a single criterion whatever the number of requirements, always met by the cats that remain), over the sum of all the weights; a preference not sent counts as fully met. Cats that match nothing of what was sent are left out.',
      'Without any of age, gender, characteristics or activityLevel, the urgent and longest-waiting cats that pass the excluding criteria are returned one by one, with a score of 100.',
      'Cats adopted together take a single slot and are only listed if both are available and pass the excluding criteria.',
      'Ordered by the rounded score; ties: urgent cats first, then the longest-waiting.',
    ].join(' '),
  })
  @ApiOkResponse({ type: CatRecommendationsDto })
  @ApiBadRequestResponse({
    description: 'Invalid body or unknown characteristic codes',
  })
  recommend(
    @Body() dto: CatRecommendationsRequestDto,
  ): Promise<CatRecommendationsDto> {
    return this.catsService.findRecommendations(dto);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Detail of a cat available for adoption.' })
  @ApiOkResponse({ type: PublicCatDetailDto })
  @ApiNotFoundResponse({
    description: 'No available cat exists with this slug',
  })
  findOne(@Param('slug') slug: string): Promise<PublicCatDetailDto> {
    return this.catsService.findPublicBySlug(slug);
  }
}
