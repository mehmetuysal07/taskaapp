# İş Takibi

NestJS REST API ve Next.js arayüzüyle çalışan tek kullanıcılı görev takip uygulaması. SQLite veritabanı `backend/data/app.db` konumunda tutulur. Rapor günleri İstanbul saatine göre hesaplanır.

## Yerel kurulum

Node.js 22 LTS veya daha yeni bir LTS sürümü ve npm kullanın.

```bash
npm ci
npm run setup
npm run build
```

Kurulum ilk çalıştırmada JWT ve Web Push anahtarları üretir ve SQLite migration'larını uygular. İlk hesabı oluşturmak için aşağıdaki komutları bash veya zsh içinde çalıştırın.

```bash
printf 'En az 12 karakterli bir parola: '
stty -echo
IFS= read -r TRACKER_PASSWORD
stty echo
printf '\n'
TRACKER_PASSWORD="$TRACKER_PASSWORD" npm run create-user -w backend -- sen@example.com
unset TRACKER_PASSWORD
```

API ve arayüzü ayrı terminallerde başlatın.

```bash
npm run start -w backend
npm run start -w frontend
```

Uygulama `http://localhost:3000` adresindedir. **Bildirimleri aç** düğmesiyle tarayıcıya izin verin. Telefonda geçerli HTTPS gerekir. iOS'ta uygulamayı ana ekrana ekleyerek açın. Görev firmaya gönderildiğinde ilk bildirim bir sonraki dakika kontrolünde, diğerleri 12, 24, 36 ve 48. saatlerde gönderilir. Teslim edilemeyen hatırlatmalar için yeniden deneme yapılır.

## Görev akışı

**Görevler → Yeni görev** formunda görev adını ve ekleyen personelin adını girin. İşi yapan kişiyi personel listesinden seçin. İlk kullanımda **Personel ekle** ile listeye isim ekleyebilirsiniz. **Yapılan işlem** alanına yapılan işi yazın, durumu seçip **Kaydet** düğmesine basın. Görev detayında durum ve personel bilgileri güncellenebilir.

Durumlar Bekleniyor, Karşılandı, Analiz Ediliyor, Firmaya Gönderildi, Reddedildi ve Sonuçlandı. Firma gönderimine geçildiğinde hatırlatmalar planlanır. Görev bu durumdan çıktığında bekleyen hatırlatmalar iptal edilir. Önceden kaydedilmiş görevlerin personel alanları düzenleme sırasında doldurulabilir.

## Dağıtım ve yedek

Docker örneğini `docker compose up -d --build` ile başlatabilirsiniz. Önce yerel kurulumu tamamlayın veya `backend/.env` dosyasını oluşturun. Arayüzün Next.js sunucusunu, API'ye ulaşabileceği bir ortamda çalıştırıp `API_URL` değişkenini NestJS sunucusunun adresine ayarlayın. HTTPS ortamında backend'e `COOKIE_SECURE=true` verin. PWA anahtarı API üzerinden sağlanır. SQLite için kalıcı disk kullanın.

`sqlite3` kurulu bir ortamda `npm run backup -w backend` komutu, çalışan veritabanının tutarlı bir kopyasını `backend/data/backups/` altına alır. Otomatik yedek için `backend/.env` dosyasına `DAILY_BACKUP=true` ekleyin. Backend, İstanbul saatiyle her gün 03.00'te yedek alır. `BACKUP_DIRECTORY` ile hedefi değiştirebilirsiniz.

## İsteğe bağlı kanallar

SMTP hatırlatmalarını açmak için `backend/.env` dosyasına `SMTP_URL` ve `SMTP_FROM` ekleyin. E-posta uygulama hesabının adresine gider. `WEEKLY_REPORT_EMAIL=true` ayarı önceki haftanın özetini her pazartesi İstanbul saatiyle 09.00'da gönderir. Raporlar ekranındaki **Yazdır / PDF** düğmesi seçili dönemi PDF olarak kaydetmek için tarayıcının yazdırma penceresini açar.

Telegram hatırlatmaları için `TELEGRAM_BOT_TOKEN` ve `TELEGRAM_CHAT_ID` ayarlayın. Kanallardaki değişiklikler yeni hatırlatma planlarına uygulanır. Süresi gelmiş kayıtların işlenmesi için backend çalışır durumda olmalıdır.
