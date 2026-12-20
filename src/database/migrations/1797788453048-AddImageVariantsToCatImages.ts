import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddImageVariantsToCatImages1797788453048 implements MigrationInterface {
  name = 'AddImageVariantsToCatImages1797788453048';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "cat_images" ADD "image_base" text`);
    await queryRunner.query(`ALTER TABLE "cat_images" ADD "width" integer`);
    await queryRunner.query(`ALTER TABLE "cat_images" ADD "height" integer`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "cat_images" DROP COLUMN "height"`);
    await queryRunner.query(`ALTER TABLE "cat_images" DROP COLUMN "width"`);
    await queryRunner.query(
      `ALTER TABLE "cat_images" DROP COLUMN "image_base"`,
    );
  }
}
