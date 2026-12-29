// Paketlemeden sonra exe'ye oyunun simgesini ve adını yazar. Saf JavaScript'tir, Linux'ta da çalışır.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as ResEdit from 'resedit';

export default async function ({ appOutDir, packager }) {
  const { productName, version } = packager.appInfo;
  const yol = join(appOutDir, `${productName}.exe`);
  const exe = ResEdit.NtExecutable.from(readFileSync(yol));
  const res = ResEdit.NtExecutableResource.from(exe);
  const ikon = ResEdit.Data.IconFile.from(readFileSync('gorseller/logo/starbelt.ico'));
  for (const grup of ResEdit.Resource.IconGroupEntry.fromEntries(res.entries)) {
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, grup.id, grup.lang, ikon.icons.map((x) => x.data));
  }
  for (const bilgi of ResEdit.Resource.VersionInfo.fromEntries(res.entries)) {
    for (const dil of bilgi.getAllLanguagesForStringValues()) {
      bilgi.setStringValues(dil, { ProductName: productName, FileDescription: productName, InternalName: productName, OriginalFilename: `${productName}.exe`, CompanyName: '', LegalCopyright: '' });
    }
    const [a, b, c] = version.split('.').map(Number);
    bilgi.setFileVersion(a, b, c, 0);
    bilgi.setProductVersion(a, b, c, 0);
    bilgi.outputToResourceEntries(res.entries);
  }
  res.outputResource(exe);
  writeFileSync(yol, Buffer.from(exe.generate()));
}
