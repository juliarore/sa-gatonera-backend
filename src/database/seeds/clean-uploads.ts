import { existsSync } from 'node:fs';
import dataSource from '../data-source';
import { CatImage } from '../../modules/cat-images/entities/cat-image.entity';
import { CAT_UPLOADS_DIR } from '../../modules/cat-images/constants/image-storage.constants';
import {
  findOrphanImageFiles,
  removeFiles,
} from '../../modules/cat-images/utils/image-files';

async function cleanUploads() {
  const confirm = process.argv.includes('--confirm');

  await dataSource.initialize();
  try {
    const images = await dataSource.getRepository(CatImage).find({
      select: { imageUrl: true, imageBase: true },
    });

    if (images.length === 0) {
      throw new Error(
        'No rows found in cat_images: refusing to treat every file as unreferenced.',
      );
    }

    if (!existsSync(CAT_UPLOADS_DIR)) {
      console.log(`Nothing to clean: ${CAT_UPLOADS_DIR} does not exist.`);
      return;
    }

    const orphans = await findOrphanImageFiles(images);

    if (orphans.length === 0) {
      console.log('No unreferenced files in uploads/cats.');
      return;
    }

    console.log(`Unreferenced files in uploads/cats (${orphans.length}):`);
    orphans.forEach((name) => console.log(`  ${name}`));

    if (!confirm) {
      console.log('Nothing deleted. Run again with --confirm to delete them.');
      return;
    }

    await removeFiles(orphans);
    console.log(`Deleted ${orphans.length} files.`);
  } finally {
    await dataSource.destroy();
  }
}

cleanUploads().catch((error) => {
  console.error(error);
  process.exit(1);
});
