#!/usr/bin/env bash
# GitHub'daki yayin dalında yeni sürüm varsa paketler ve indirme sayfasına koyar. Zamanlayıcı 2 dakikada bir çağırır.
# Ayarlar /etc/starbelt.conf: ADRES (https://...), SAYFA (yayın klasörü), DAL
set -euo pipefail

yayinla() {
  cd "$(dirname "$(readlink -f "$0")")/.."
  : "${ADRES:?}" "${SAYFA:?}" "${DAL:=yayin}"
  local durum="${DURUM:-$HOME/durum}"
  mkdir -p "$durum" "$SAYFA"
  exec 9>"$durum/kilit"
  flock -n 9 || { echo "Önceki yayın sürüyor."; exit 0; }

  git fetch -q origin "$DAL"
  local yeni surum
  yeni=$(git rev-parse FETCH_HEAD)
  [ "$yeni" = "$(cat "$durum/yayinlanan" 2>/dev/null || true)" ] && [ "${1:-}" != "--yeniden" ] && exit 0
  # Aynı sürüm üç kez paketlenemediyse yeni bir gönderim beklenir
  local deneme=0
  [ "$(cut -d' ' -f1 "$durum/deneme" 2>/dev/null || true)" = "$yeni" ] && deneme=$(cut -d' ' -f2 "$durum/deneme")
  if [ "$deneme" -ge 3 ] && [ "${1:-}" != "--yeniden" ]; then exit 0; fi
  echo "$yeni $((deneme + 1))" > "$durum/deneme"

  git reset -q --hard "$yeni"
  surum=$(node -p "require('./package.json').version")
  echo "Starbelt $surum paketleniyor (${yeni:0:7})"
  npm ci --no-audit --no-fund --loglevel=error
  STARBELT_ADRES="$ADRES" node sunucu/kurulumPaketi.mjs

  # Önce paketler, en son latest.yml: yarım yükleme sırasında oyunlar eski sürümü görür
  local kaynak=dist/kurulum/nsis-web
  install -m 644 "$kaynak"/*.7z "$kaynak"/Starbelt-Kur-*.exe "$SAYFA/"
  install -m 644 "$kaynak/Starbelt-Kur-$surum.exe" "$SAYFA/.kur" && mv "$SAYFA/.kur" "$SAYFA/Starbelt-Kur.exe"
  install -m 644 sunucu/site/* "$SAYFA/"
  sed "s/{{SURUM}}/$surum/g" sunucu/site/index.html > "$SAYFA/.sayfa" && chmod 644 "$SAYFA/.sayfa" && mv "$SAYFA/.sayfa" "$SAYFA/index.html"
  install -m 644 "$kaynak/latest.yml" "$SAYFA/.latest" && mv "$SAYFA/.latest" "$SAYFA/latest.yml"

  # Son 5 sürüm kalır
  local uzanti
  for uzanti in 'uzay-oyunu-*.7z' 'Starbelt-Kur-*.exe'; do
    find "$SAYFA" -maxdepth 1 -name "$uzanti" -printf '%T@ %p\n' | sort -rn | tail -n +6 | cut -d' ' -f2- | xargs -r -d '\n' rm --
  done
  rm -rf dist/kurulum
  echo "$yeni" > "$durum/yayinlanan"
  echo "Starbelt $surum yayında: $ADRES"
}
yayinla "$@"
exit
