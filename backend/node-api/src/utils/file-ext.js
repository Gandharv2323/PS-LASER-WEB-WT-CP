// Lower-case extension of a client-supplied file name (".dxf"), "" when there is none.
import path from 'node:path';

export const extensionOf = (fileName) => path.extname(String(fileName || '')).toLowerCase();
