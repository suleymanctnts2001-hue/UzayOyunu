// Windows paketine girecek koffi.node dosyasını dist/koffi-win içine hazırlar (Linux'ta npm bu dosyayı kurmaz).
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';

const surum = JSON.parse(readFileSync('node_modules/koffi/package.json', 'utf8')).version;
const klasor = 'dist/koffi-win';
const hedef = `${klasor}/${surum}/koffi.node`;
const kurulu = 'node_modules/@koromix/koffi-win32-x64/win32_x64/koffi.node';
mkdirSync(`${klasor}/${surum}`, { recursive: true });
if (!existsSync(hedef)) {
  if (existsSync(kurulu)) cpSync(kurulu, hedef);
  else {
    const kabuk = process.platform === 'win32';
    const [{ filename }] = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', klasor, `@koromix/koffi-win32-x64@${surum}`], { shell: kabuk }).toString());
    execFileSync('tar', ['xzf', filename, '--strip-components=2', '-C', surum, 'package/win32_x64/koffi.node'], { cwd: klasor });
    rmSync(`${klasor}/${filename}`);
  }
}
cpSync(hedef, `${klasor}/koffi.node`);
