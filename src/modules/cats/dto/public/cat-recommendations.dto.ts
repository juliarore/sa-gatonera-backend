import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEnum, IsString } from 'class-validator';
import { WhenPresent } from '../../../../common/validators/presence.validators';
import {
  ActivityLevel,
  AgeGroup,
  CatGender,
  CompatibleWith,
  RecommendationReasonCode,
} from '../../enums';
import { PublicPairedCatDto } from './public-cat-detail.dto';
import { PublicCatDto } from './public-cat.dto';

/** Què busca la persona adoptant. Un camp omès vol dir "sense preferència". */
export class CatRecommendationsRequestDto {
  @ApiPropertyOptional({ enum: AgeGroup })
  @WhenPresent()
  @IsEnum(AgeGroup)
  age?: AgeGroup;

  @ApiPropertyOptional({ enum: CatGender })
  @WhenPresent()
  @IsEnum(CatGender)
  gender?: CatGender;

  @ApiPropertyOptional({ description: 'The cat must get along with cats' })
  @WhenPresent()
  @IsBoolean()
  needsCats?: boolean;

  @ApiPropertyOptional({ description: 'The cat must get along with dogs' })
  @WhenPresent()
  @IsBoolean()
  needsDogs?: boolean;

  @ApiPropertyOptional({ description: 'The cat must get along with children' })
  @WhenPresent()
  @IsBoolean()
  needsChildren?: boolean;

  @ApiPropertyOptional({
    type: [String],
    example: ['affectionate', 'playful'],
    description: 'Characteristic codes',
  })
  @WhenPresent()
  @IsArray()
  @IsString({ each: true })
  characteristics?: string[];

  @ApiPropertyOptional({ enum: ActivityLevel })
  @WhenPresent()
  @IsEnum(ActivityLevel)
  activityLevel?: ActivityLevel;
}

export class RecommendationReasonDto {
  @ApiProperty({ enum: RecommendationReasonCode })
  code: RecommendationReasonCode;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Only for "characteristics": selected characteristic codes the cat has',
  })
  characteristics?: string[];

  @ApiPropertyOptional({
    enum: CompatibleWith,
    isArray: true,
    description: 'Only for "compatibility": requirements the cat meets',
  })
  with?: CompatibleWith[];
}

export class CatRecommendationDto {
  @ApiProperty({ type: PublicCatDto })
  cat: PublicCatDto;

  @ApiProperty({
    type: PublicPairedCatDto,
    nullable: true,
    description: 'The cat that is adopted together with this one',
  })
  pairedCat: PublicPairedCatDto | null;

  @ApiProperty({ type: 'integer', minimum: 0, maximum: 100, example: 86 })
  score: number;

  @ApiProperty({ type: [RecommendationReasonDto] })
  reasons: RecommendationReasonDto[];
}

export class CatRecommendationsDto {
  @ApiProperty({ type: [CatRecommendationDto] })
  items: CatRecommendationDto[];
}
