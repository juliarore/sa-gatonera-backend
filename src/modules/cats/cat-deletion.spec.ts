import { mkdirSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { ConflictException, Logger } from '@nestjs/common';
import { restoreFsPromises } from '../../../test/helpers/fs-mocks';
import {
  convertedImage,
  legacyImage,
  variantNames,
} from '../../../test/helpers/image-fixtures';
import {
  emptyDir,
  listFiles,
  removeDir,
  touchFiles,
} from '../../../test/helpers/temp-uploads';
import { AdoptionRequest } from '../adoption-requests/entities/adoption-request.entity';
import { CAT_UPLOADS_DIR } from '../cat-images/constants/image-storage.constants';
import { CatImage } from '../cat-images/entities/cat-image.entity';
import { CatsService } from './cats.service';
import { Cat } from './entities/cat.entity';

jest.mock('node:fs/promises', () =>
  require('../../../test/helpers/fs-mocks').spyableFsPromises(),
);

jest.mock('../cat-images/constants/image-storage.constants', () =>
  require('../../../test/helpers/temp-uploads').tempStorageConstants(
    'cat-deletion',
    jest.requireActual('../cat-images/constants/image-storage.constants'),
  ),
);

const CAT_ID = '22222222-2222-4222-8222-222222222222';

const files = () => listFiles(CAT_UPLOADS_DIR);

describe('CatsService.deleteForAdmin', () => {
  let images: Array<Pick<CatImage, 'imageUrl' | 'imageBase'>>;
  let hasAdoptionRequests: boolean;
  let deleted: string[];
  let service: CatsService;

  beforeEach(() => {
    mkdirSync(CAT_UPLOADS_DIR, { recursive: true });
    images = [];
    hasAdoptionRequests = false;
    deleted = [];

    const cat = Object.assign(new Cat(), {
      id: CAT_ID,
      name: 'Tango',
      adoptionGroupId: null,
    });
    const cats = {
      findOne: () => Promise.resolve(cat),
      delete: (id: string) => {
        deleted.push(id);
        return Promise.resolve();
      },
    };
    const repositories = new Map<unknown, unknown>([
      [Cat, cats],
      [
        AdoptionRequest,
        { existsBy: () => Promise.resolve(hasAdoptionRequests) },
      ],
      [CatImage, { find: () => Promise.resolve(images) }],
    ]);
    const manager = {
      getRepository: (entity: unknown) => repositories.get(entity),
      transaction: <T>(work: (manager: unknown) => Promise<T>) => work(manager),
    };

    service = new CatsService({ manager } as never);
  });

  afterEach(() => {
    restoreFsPromises();
    emptyDir(CAT_UPLOADS_DIR);
  });

  afterAll(() => {
    removeDir(CAT_UPLOADS_DIR);
  });

  it('deletes the variants of converted photos and the original of legacy ones', async () => {
    images = [
      convertedImage('tango-aaaaaa'),
      convertedImage('tango-bbbbbb'),
      legacyImage('tango-old111.jpeg'),
    ];
    touchFiles(
      CAT_UPLOADS_DIR,
      ...variantNames('tango-aaaaaa'),
      ...variantNames('tango-bbbbbb'),
    );
    touchFiles(CAT_UPLOADS_DIR, 'tango-old111.jpeg');
    touchFiles(CAT_UPLOADS_DIR, 'other-cat-480.jpg');

    await service.deleteForAdmin(CAT_ID);

    expect(deleted).toEqual([CAT_ID]);
    expect(files()).toEqual(['other-cat-480.jpg']);
  });

  it('succeeds for a cat without photos', async () => {
    await expect(service.deleteForAdmin(CAT_ID)).resolves.toBeUndefined();
    expect(deleted).toEqual([CAT_ID]);
  });

  it('succeeds when the files no longer exist', async () => {
    images = [convertedImage('tango-aaaaaa')];

    await expect(service.deleteForAdmin(CAT_ID)).resolves.toBeUndefined();
  });

  it('does not fail the request when a file cannot be deleted', async () => {
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    images = [convertedImage('tango-aaaaaa')];
    touchFiles(CAT_UPLOADS_DIR, ...variantNames('tango-aaaaaa'));
    jest.mocked(rm).mockRejectedValue(new Error('EACCES'));

    await expect(service.deleteForAdmin(CAT_ID)).resolves.toBeUndefined();

    expect(deleted).toEqual([CAT_ID]);
    expect(error).toHaveBeenCalledTimes(6);
    error.mockRestore();
  });

  it('keeps the files when the cat has adoption requests', async () => {
    hasAdoptionRequests = true;
    images = [legacyImage('tango-old111.jpeg')];
    touchFiles(CAT_UPLOADS_DIR, 'tango-old111.jpeg');

    await expect(service.deleteForAdmin(CAT_ID)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(deleted).toEqual([]);
    expect(files()).toEqual(['tango-old111.jpeg']);
  });
});
