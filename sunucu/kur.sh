#!/usr/bin/env bash
# Starbelt güncelleme sunucusunu Ubuntu'ya kurar (dokuman/SUNUCU.md). Yeniden çalıştırmak zararsızdır.
#   sudo bash kur.sh                    adres sunucunun IP'sinden türetilir
#   sudo bash kur.sh oyun.ornek.com     kendi alan adın (önce sunucunun IP'sine yönlendir)
set -euo pipefail
DEPO="${DEPO:-suleymanctnts2001-hue/UzayOyunu}"
DAL="${DAL:-yayin}"
EV=/home/starbelt
SAYFA=/var/www/starbelt
dur() { echo "HATA: $*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || dur "sudo ile çalıştır: sudo bash kur.sh"
. /etc/os-release
[ "$ID" = ubuntu ] && [ "${VERSION_ID%%.*}" -ge 22 ] || dur "Ubuntu 22.04 veya üstü gerekli."
[ "$(uname -m)" = x86_64 ] || dur "Bu sunucu $(uname -m) işlemcili. Paketleme x86_64 ister."
[ "$(df --output=avail -BG / | tail -1 | tr -dc 0-9)" -ge 8 ] || dur "En az 8 GB boş disk gerekli."

ALAN="${1:-$(. /etc/starbelt.conf 2>/dev/null && echo "${ADRES#https://}" || true)}"
if [ -z "$ALAN" ]; then
  IP=$(curl -4fsS --max-time 15 https://api.ipify.org) || dur "Sunucunun IP'si bulunamadı. Alan adını elle ver."
  ALAN="${IP//./-}.sslip.io"
fi
[[ "$ALAN" =~ ^[A-Za-z0-9.-]+$ ]] || dur "Alan adı yalnızca ad olmalı, örnek: oyun.ornek.com"
if ss -ltnpH '( sport = :80 or sport = :443 )' | grep -v caddy | grep -q .; then
  dur "80 ya da 443 portunu başka bir program kullanıyor (ss -ltnp ile bak). Hiçbir şey değiştirilmedi."
fi

echo "== Programlar kuruluyor"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq curl git gpg ca-certificates >/dev/null
if ! command -v caddy >/dev/null; then
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy.gpg
  echo "deb [signed-by=/usr/share/keyrings/caddy.gpg] https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main" > /etc/apt/sources.list.d/caddy.list
fi
if ! node -e 'process.exit(+process.versions.node.split(".")[0] >= 22 ? 0 : 1)' 2>/dev/null; then
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/nodesource.gpg
  echo "deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main" > /etc/apt/sources.list.d/nodesource.list
fi
apt-get update -qq
apt-get install -y -qq caddy nodejs >/dev/null

# Paketleme az bellekte yarıda kesilmesin
if [ "$(awk '/MemTotal|SwapTotal/ {t += $2} END {print int(t / 1024)}' /proc/meminfo)" -lt 3800 ] && [ ! -e /swapfile ]; then
  echo "== 3 GB takas alanı açılıyor"
  fallocate -l 3G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "== Oyun dosyaları alınıyor"
id starbelt >/dev/null 2>&1 || useradd --create-home --shell /bin/bash starbelt
install -d -o starbelt -g starbelt -m 755 "$SAYFA"
birlikte() { sudo -u starbelt -H env GIT_TERMINAL_PROMPT=0 "$@"; }
KAYNAK="https://github.com/$DEPO.git"
if ! birlikte git ls-remote -q "$KAYNAK" "$DAL" >/dev/null 2>&1; then
  # Depo gizli: sunucuya yalnızca okuma izni veren bir anahtar
  KAYNAK="git@github.com:$DEPO.git"
  birlikte mkdir -p -m 700 "$EV/.ssh"
  [ -f "$EV/.ssh/id_ed25519" ] || birlikte ssh-keygen -q -t ed25519 -N '' -C starbelt-sunucu -f "$EV/.ssh/id_ed25519"
  # GitHub'ın anahtarı https üzerinden doğrulanmış kaynaktan alınır
  curl -fsSL https://api.github.com/meta | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>JSON.parse(s).ssh_keys.forEach(k=>console.log("github.com "+k)))' | birlikte tee "$EV/.ssh/known_hosts" >/dev/null
  if ! birlikte git ls-remote -q "$KAYNAK" >/dev/null 2>&1; then
    echo; echo "Depo gizli. Şu satırı GitHub'da depo > Settings > Deploy keys > Add deploy key bölümüne yapıştır"
    echo "(\"Allow write access\" kapalı kalsın), sonra bu komutu yeniden çalıştır:"; echo
    cat "$EV/.ssh/id_ed25519.pub"; exit 1
  fi
fi
if [ -d "$EV/oyun/.git" ]; then
  systemctl stop starbelt-yayin.timer starbelt-yayin.service 2>/dev/null || true
  birlikte git -C "$EV/oyun" remote set-url origin "$KAYNAK"
  birlikte git -C "$EV/oyun" fetch -q origin "$DAL" && birlikte git -C "$EV/oyun" reset -q --hard FETCH_HEAD
else birlikte git clone -q --depth 1 --branch "$DAL" "$KAYNAK" "$EV/oyun"; fi

echo "== Web sunucusu ayarlanıyor: https://$ALAN"
cat > /etc/starbelt.conf <<EOF
ADRES=https://$ALAN
SAYFA=$SAYFA
DAL=$DAL
EOF
cat > /etc/caddy/starbelt.caddy <<EOF
$ALAN {
	root * $SAYFA
	@degisen path / /index.html /latest.yml /Starbelt-Kur.exe *.html *.webp
	header @degisen Cache-Control "no-cache"
	@gizli path */.*
	respond @gizli 404
	reverse_proxy /api/* 127.0.0.1:8090
	file_server
}
EOF
if ! grep -qs 'import /etc/caddy/starbelt.caddy' /etc/caddy/Caddyfile; then
  [ -f /etc/caddy/Caddyfile ] && cp /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.yedek.$(date +%s)"
  # Caddy'nin kurulumla gelen örnek sayfası 80 portunu tutar, yerine bizimki geçer
  if grep -qs '/usr/share/caddy' /etc/caddy/Caddyfile; then : > /etc/caddy/Caddyfile; fi
  echo 'import /etc/caddy/starbelt.caddy' >> /etc/caddy/Caddyfile
fi
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || dur "Caddy ayarı geçersiz: caddy validate --config /etc/caddy/Caddyfile"
systemctl enable -q --now caddy
systemctl reload caddy
if command -v ufw >/dev/null && ufw status | grep -q '^Status: active'; then ufw allow 80,443/tcp >/dev/null; fi

cat > /etc/systemd/system/starbelt-yayin.service <<EOF
[Unit]
Description=Starbelt yeni sürümü paketler ve yayınlar
After=network-online.target
[Service]
Type=oneshot
User=starbelt
EnvironmentFile=/etc/starbelt.conf
ExecStart=$EV/oyun/sunucu/yayinla.sh
TimeoutStartSec=45min
Nice=10
EOF
cat > /etc/systemd/system/starbelt-yayin.timer <<EOF
[Unit]
Description=Starbelt için GitHub'a bakar
[Timer]
OnBootSec=1min
OnUnitInactiveSec=2min
[Install]
WantedBy=timers.target
EOF
if [ ! -s /etc/starbelt-yonetici.conf ]; then
  (umask 077; echo "SIRALAMA_YONETICI=$(node -p "require('crypto').randomBytes(12).toString('hex')")" > /etc/starbelt-yonetici.conf)
fi
cat > /etc/systemd/system/starbelt-siralama.service <<EOF
[Unit]
Description=Starbelt arkadaş denemesi sıralaması
After=network.target
[Service]
User=starbelt
Environment=SIRALAMA_DOSYASI=$EV/siralama.json
EnvironmentFile=/etc/starbelt-yonetici.conf
ExecStart=/usr/bin/env node $EV/oyun/sunucu/siralama.mjs
Restart=always
RestartSec=3
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
echo "== İlk paket hazırlanıyor (sunucunun hızına göre birkaç dakika sürer)"
if ! systemctl start starbelt-yayin.service; then
  journalctl -u starbelt-yayin -n 40 --no-pager; dur "Paketleme başarısız, yukarıdaki satırları gönder."
fi
systemctl enable -q --now starbelt-yayin.timer
systemctl enable -q starbelt-siralama
systemctl restart starbelt-siralama

for _ in $(seq 20); do
  if curl -fsS --max-time 10 "https://$ALAN/latest.yml" >/dev/null 2>&1; then
    curl -fsS --max-time 10 "https://$ALAN/api/liste?ad=seviye" >/dev/null || dur "İndirme sayfası açık ama sıralama çalışmıyor: journalctl -u starbelt-siralama -n 30"
    echo; echo "HAZIR. Arkadaşlarına bu adresi gönder: https://$ALAN"
    echo; echo "Yönetici sayfası (yalnızca senin için): https://$ALAN/yonetim.html"
    echo "Yönetici şifresi: $(cut -d= -f2 /etc/starbelt-yonetici.conf)   (kimseyle paylaşma)"; exit 0
  fi
  sleep 3
done
dur "Paket hazır ama https://$ALAN açılmıyor. VPS panelindeki güvenlik duvarında 80 ve 443 portlarını aç. Ayrıntı: journalctl -u caddy -n 30"
