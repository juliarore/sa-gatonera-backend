type FsPromises = typeof import('node:fs/promises');

const actualFs = () => jest.requireActual<FsPromises>('node:fs/promises');
const mockedFs = () => jest.requireMock<FsPromises>('node:fs/promises');

export const spyableFsPromises = () => {
  const actual = actualFs();

  return {
    ...actual,
    writeFile: jest.fn(actual.writeFile),
    rm: jest.fn(actual.rm),
  };
};

export const restoreFsPromises = () => {
  jest.mocked(mockedFs().rm).mockImplementation(actualFs().rm);
  jest.mocked(mockedFs().writeFile).mockImplementation(actualFs().writeFile);
};

export const actualRm: FsPromises['rm'] = (...args) => actualFs().rm(...args);

export const actualWriteFile: FsPromises['writeFile'] = (...args) =>
  actualFs().writeFile(...args);
