export class StorageNotFoundError extends Error {
  constructor(locator) {
    super(`stored object not found: ${locator}`);
    this.name = 'StorageNotFoundError';
  }
}
