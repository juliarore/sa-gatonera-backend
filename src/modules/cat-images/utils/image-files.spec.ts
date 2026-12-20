import { rm } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { Logger } from '@nestjs/common';
import { CAT_UPLOADS_DIR } from '../constants/image-storage.constants';
import {
  convertedImage,
  legacyImage,
  variantNames,
} from '../../../../test/helpers/image-fixtures';
import { actualRm, restoreFsPromises } from '../../../../test/helpers/fs-mocks';
import {
  emptyDir,
  listFiles,
  removeDir,
  touchFiles,
} from '../../../../test/helpers/temp-uploads';
import {
  findOrphanImageFiles,
  listImageFiles,
  removeImageFiles,
} from './image-files';

jest.mock('node:fs/promises', () =>
  require('../../../../test/helpers/fs-mocks').spyableFsPromises(),
);

jest.mock('../constants/image-storage.constants', () =>
  require('../../../../test/helpers/temp-uploads').tempStorageConstants(
    'image-files',
    jest.requireActual('../constants/image-storage.constants'),
  ),
);

const touch = (...names: string[]) => touchFiles(CAT_UPLOADS_DIR, ...names);
const files = () => listFiles(CAT_UPLOADS_DIR);

describe('image files', () => {
  afterEach(() => {
    restoreFsPromises();
    emptyDir(CAT_UPLOADS_DIR);
  });

  afterAll(() => {
    removeDir(CAT_UPLOADS_DIR);
  });

  describe('listImageFiles', () => {
    it('lists only the original for a legacy row', () => {
      expect(
        listImageFiles(legacyImage('nala-ab12cd.jpeg'), [
          'nala-ab12cd.jpeg',
          'nala-ab12cd-480.jpg',
        ]),
      ).toEqual(['nala-ab12cd.jpeg']);
    });

    it('lists every WebP and JPG variant of a converted row, whatever the width', () => {
      const names = [
        ...variantNames('nala-ab12cd', [480, 768]),
        ...variantNames('nala-zz99zz'),
        'nala-ab12cd.jpeg',
      ];

      expect(
        listImageFiles(convertedImage('nala-ab12cd'), names).sort(),
      ).toEqual(variantNames('nala-ab12cd', [480, 768]));
    });

    it('does not mistake the variants of a longer base for its own', () => {
      expect(
        listImageFiles(convertedImage('nala-ab12cd'), [
          'nala-ab12cd-zz99zz-480.jpg',
          'nala-ab12cd-480.jpg',
          'nala-ab12cd-480.png',
        ]),
      ).toEqual(['nala-ab12cd-480.jpg']);
    });

    it('ignores any directory in the stored paths', () => {
      expect(
        listImageFiles(
          {
            imageBase: '/uploads/cats/../../etc/nala',
            imageUrl: '/x/../passwd',
          },
          ['nala-480.jpg', 'etc-480.jpg'],
        ),
      ).toEqual(['nala-480.jpg']);
    });
  });

  describe('removeImageFiles', () => {
    it('deletes the six variants of a converted photo and nothing else', async () => {
      touch(...variantNames('nala-ab12cd'), ...variantNames('nala-zz99zz'));

      await removeImageFiles([convertedImage('nala-ab12cd')]);

      expect(files()).toEqual(variantNames('nala-zz99zz'));
    });

    it('deletes every variant of a photo with non-standard widths', async () => {
      touch(
        ...variantNames('nala-ab12cd', [480, 768]),
        ...variantNames('nala-zz99zz', [480, 1000]),
      );

      await removeImageFiles([convertedImage('nala-ab12cd')]);

      expect(files()).toEqual(variantNames('nala-zz99zz', [480, 1000]));
    });

    it('does not fail when the uploads directory does not exist', async () => {
      removeDir(CAT_UPLOADS_DIR);

      await expect(
        removeImageFiles([convertedImage('nala-ab12cd')]),
      ).resolves.toBeUndefined();
      mkdirSync(CAT_UPLOADS_DIR);
    });

    it('deletes only the original of a legacy photo', async () => {
      touch('nala-old111.jpeg', 'nala-old111-480.jpg');

      await removeImageFiles([legacyImage('nala-old111.jpeg')]);

      expect(files()).toEqual(['nala-old111-480.jpg']);
    });

    it('deletes a mix of legacy and converted photos', async () => {
      touch(
        'tango-old111.jpeg',
        ...variantNames('tango-ab12cd'),
        ...variantNames('tango-zz99zz'),
      );

      await removeImageFiles([
        legacyImage('tango-old111.jpeg'),
        convertedImage('tango-ab12cd'),
        convertedImage('tango-zz99zz'),
      ]);

      expect(files()).toEqual([]);
    });

    it('does not fail for files that do not exist', async () => {
      touch('nala-ab12cd-480.webp');

      await expect(
        removeImageFiles([
          convertedImage('nala-ab12cd'),
          legacyImage('gone.jpeg'),
        ]),
      ).resolves.toBeUndefined();

      expect(files()).toEqual([]);
    });

    it('logs and keeps going when a deletion fails', async () => {
      const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      touch(...variantNames('nala-ab12cd'));
      jest
        .mocked(rm)
        .mockImplementation((path, options) =>
          String(path).endsWith('-960.webp')
            ? Promise.reject(new Error('EBUSY'))
            : actualRm(path, options),
        );

      await expect(
        removeImageFiles([convertedImage('nala-ab12cd')]),
      ).resolves.toBeUndefined();

      expect(files()).toEqual(['nala-ab12cd-960.webp']);
      expect(error).toHaveBeenCalledWith(
        'Could not delete nala-ab12cd-960.webp',
        expect.any(String),
      );
      error.mockRestore();
    });
  });

  describe('findOrphanImageFiles', () => {
    it('keeps referenced variants and legacy files and flags the rest', async () => {
      touch(
        ...variantNames('nala-ab12cd'),
        'tango-old111.jpeg',
        ...variantNames('gone-zz99zz'),
        'stray.png',
      );

      const orphans = await findOrphanImageFiles([
        convertedImage('nala-ab12cd'),
        legacyImage('tango-old111.jpeg'),
      ]);

      expect(orphans.sort()).toEqual(
        [...variantNames('gone-zz99zz'), 'stray.png'].sort(),
      );
    });

    it('does not flag the referenced variants of non-standard widths', async () => {
      touch(
        ...variantNames('nala-ab12cd', [480, 768]),
        ...variantNames('tango-ab12cd', [480, 960, 1000]),
        ...variantNames('gone-zz99zz', [480, 768]),
      );

      const orphans = await findOrphanImageFiles([
        convertedImage('nala-ab12cd'),
        convertedImage('tango-ab12cd'),
      ]);

      expect(orphans.sort()).toEqual(variantNames('gone-zz99zz', [480, 768]));
    });

    it('flags a variant whose row no longer exists even if a sibling is referenced', async () => {
      touch(...variantNames('nala-ab12cd'), ...variantNames('nala-deleted'));

      const orphans = await findOrphanImageFiles([
        convertedImage('nala-ab12cd'),
      ]);

      expect(orphans.sort()).toEqual(variantNames('nala-deleted'));
    });
  });
});
