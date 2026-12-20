import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { In } from 'typeorm';
import type { EntityManager } from 'typeorm';
import dataSource from '../data-source';
import {
  CAT_UPLOADS_DIR,
  CAT_UPLOADS_URL_PREFIX,
} from '../../modules/cat-images/constants/image-storage.constants';
import { CatImage } from '../../modules/cat-images/entities/cat-image.entity';
import { Cat } from '../../modules/cats/entities/cat.entity';
import {
  FEATURED_CATS_FILTER,
  MAX_FEATURED_CATS,
} from '../../modules/cats/constants/featured-cats.constants';
import { CatStatus } from '../../modules/cats/enums';
import { Characteristic } from '../../modules/characteristics/entities/characteristic.entity';
import { catImagesSeed } from './cat-images.seed';
import { catsSeed } from './cats.seed';
import {
  catCharacteristicsSeed,
  characteristicsSeed,
} from './characteristics.seed';

// --insert-only (production): existing rows are never modified, and nothing is
// loaded when there are cats already unless --force is also passed.
const insertOnly = process.argv.includes('--insert-only');
const force = process.argv.includes('--force');

// The demo cats that are not in the database, adjusted to the ones that are.
async function findMissingCats(manager: EntityManager) {
  const catsRepository = manager.getRepository(Cat);
  const existing = await catsRepository.find({
    select: { slug: true },
    where: { slug: In(catsSeed.map(({ slug }) => slug)) },
  });
  const existingSlugs = new Set(existing.map(({ slug }) => slug));
  const takenGroups = new Set(
    catsSeed
      .filter(({ slug }) => existingSlugs.has(slug!))
      .flatMap(({ adoptionGroupId }) => adoptionGroupId ?? []),
  );
  let featuredSlots =
    MAX_FEATURED_CATS - (await catsRepository.countBy(FEATURED_CATS_FILTER));

  return catsSeed
    .filter(({ slug }) => !existingSlugs.has(slug!))
    .map((cat) => ({
      ...cat,
      adoptionGroupId:
        cat.adoptionGroupId && !takenGroups.has(cat.adoptionGroupId)
          ? cat.adoptionGroupId
          : null,
      isFeatured: Boolean(cat.isFeatured) && featuredSlots-- > 0,
    }));
}

async function load(manager: EntityManager) {
  const catsRepository = manager.getRepository(Cat);
  const characteristicsRepository = manager.getRepository(Characteristic);

  if (insertOnly && !force && (await catsRepository.count()) > 0) {
    console.log(
      'The cats table already has data: nothing loaded. Use --force to add the missing demo cats.',
    );
    return;
  }

  const seedCats = insertOnly ? await findMissingCats(manager) : catsSeed;
  if (seedCats.length === 0) {
    console.log('All the demo cats already exist: nothing loaded.');
    return;
  }
  const seedSlugs = new Set(seedCats.map(({ slug }) => slug));

  if (insertOnly) {
    await characteristicsRepository
      .createQueryBuilder()
      .insert()
      .values(characteristicsSeed)
      .orIgnore()
      .execute();
    await catsRepository.insert(seedCats);
  } else {
    await characteristicsRepository.upsert(characteristicsSeed, ['code']);
    await catsRepository.upsert(seedCats, ['slug']);
  }

  const characteristics = await characteristicsRepository.find();
  const byCode = new Map(characteristics.map((c) => [c.code, c]));
  const cats = (
    await catsRepository.find({ relations: { characteristics: true } })
  ).filter(({ slug }) => seedSlugs.has(slug));

  for (const cat of cats) {
    const codes = catCharacteristicsSeed[cat.slug];
    if (!codes) {
      continue;
    }
    cat.characteristics = codes.map((code) => {
      const characteristic = byCode.get(code);
      if (!characteristic) {
        throw new Error(`Unknown characteristic: ${code}`);
      }
      return characteristic;
    });
  }
  await catsRepository.save(cats);

  mkdirSync(CAT_UPLOADS_DIR, { recursive: true });

  const catIds = new Map(cats.map((cat) => [cat.slug, cat.id]));
  const catImagesRepository = manager.getRepository(CatImage);
  const existingImages = await catImagesRepository.find({
    select: { catId: true, displayOrder: true, imageUrl: true },
  });
  const existingUrls = new Map(
    existingImages.map(({ catId, displayOrder, imageUrl }) => [
      `${catId}:${displayOrder}`,
      imageUrl,
    ]),
  );
  const catImages: Partial<CatImage>[] = [];

  for (const { slug, source, altText, displayOrder } of catImagesSeed) {
    const sourcePath = join(process.cwd(), 'seed-images', source);
    const catId = catIds.get(slug);

    if (!existsSync(sourcePath)) {
      console.warn(`Seed image not found: ${source}`);
      continue;
    }
    if (!catId) {
      continue;
    }

    const codeSeed = displayOrder === 1 ? slug : `${slug}-${displayOrder}`;
    const code = createHash('sha1').update(codeSeed).digest('hex').slice(0, 6);
    const fileName = `${slug}-${code}${extname(source)}`;
    const imageUrl = `${CAT_UPLOADS_URL_PREFIX}${fileName}`;
    const existingUrl = existingUrls.get(`${catId}:${displayOrder}`);

    if (displayOrder > 1 && existingUrl && existingUrl !== imageUrl) {
      console.warn(
        `Skipping ${slug} position ${displayOrder}: it already has ${existingUrl}.`,
      );
      continue;
    }

    copyFileSync(sourcePath, join(CAT_UPLOADS_DIR, fileName));
    catImages.push({ catId, displayOrder, imageUrl, altText });
  }

  if (catImages.length > 0) {
    await catImagesRepository.upsert(catImages, ['catId', 'displayOrder']);
  }

  const available = seedCats.filter(
    ({ status }) => status === CatStatus.AVAILABLE,
  );
  const featured = seedCats.filter(({ isFeatured }) => isFeatured);
  const pairs = new Set(
    seedCats.flatMap(({ adoptionGroupId }) => adoptionGroupId ?? []),
  );

  console.log(
    `Seed completed: ${characteristicsSeed.length} characteristics, ${seedCats.length} cats and ${catImages.length} cat images ${insertOnly ? 'loaded' : 'upserted'}.`,
  );
  console.log(
    `Seeded cats: ${seedCats.length} total, ${available.length} available, ${seedCats.length - available.length} not available, ${featured.length} featured, ${pairs.size} joint-adoption pairs.`,
  );
  console.log(`Cats in the database: ${await catsRepository.count()}.`);
}

async function seed() {
  await dataSource.initialize();
  try {
    await dataSource.transaction(load);
  } finally {
    await dataSource.destroy();
  }
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
