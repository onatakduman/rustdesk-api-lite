// Console single-page app. No build step and no dependencies.

const API = '/console/api';
const state = { user: null, providers: [], version: '', overview: null, users: null };

// ---------- language: English text is the key, other languages map from it ----------
const TR = {
  'Address books': 'Adres defterleri', 'Devices': 'Cihazlar', 'Users': 'Kullanıcılar', 'Sessions': 'Oturumlar', 'Logs': 'Kayıtlar',
  'Settings': 'Ayarlar', 'Sign in': 'Giriş yap', 'Sign out': 'Çıkış yap', 'Username': 'Kullanıcı adı', 'Password': 'Parola', 'or': 'veya',
  'Continue with {0}': '{0} ile devam et', 'Your server': 'Sunucun', 'ID server': 'ID sunucusu', 'Key': 'Anahtar', 'Copy': 'Kopyala',
  'Copied': 'Kopyalandı', 'Copy client configuration': 'İstemci yapılandırmasını kopyala', 'Not set yet': 'Henüz ayarlanmadı',
  'My address book': 'Adres defterim', 'Tags': 'Etiketler', 'New address book': 'Yeni adres defteri', 'Add device': 'Cihaz ekle',
  'Search': 'Ara', 'Tiles': 'Kutular', 'List': 'Liste', 'Connect': 'Bağlan', 'Copy ID': 'ID\'yi kopyala', 'Edit': 'Düzenle',
  'Remove': 'Kaldır', 'Rename': 'Yeniden adlandır', 'Share': 'Paylaş', 'Delete': 'Sil', 'Cancel': 'Vazgeç', 'Save': 'Kaydet',
  'Name': 'Ad', 'Note': 'Not', 'Alias': 'Takma ad', 'ID': 'ID', 'Platform': 'Platform', 'Unknown': 'Bilinmiyor',
  'On another server': 'Başka bir sunucuda', 'Server address': 'Sunucu adresi', 'Server key': 'Sunucu anahtarı',
  'Leave both empty for devices on this server.': 'Bu sunucudaki cihazlar için ikisini de boş bırak.',
  'No devices here yet': 'Burada henüz cihaz yok', 'Add one with its RustDesk ID, or add it from the RustDesk app.': 'RustDesk ID\'siyle ekle ya da RustDesk uygulamasından ekle.',
  'Nothing matches the filter': 'Filtreye uyan kayıt yok', 'Read only': 'Salt okunur', 'Shared by {0}': '{0} paylaştı', 'Shared': 'Paylaşılan',
  'New tag': 'Yeni etiket', 'Edit tag': 'Etiketi düzenle', 'Color': 'Renk', 'Delete tag': 'Etiketi sil',
  'Remove {0} from this address book?': '{0} bu adres defterinden kaldırılsın mı?', 'Delete the address book {0} and its {1} entries?': '{0} adres defteri ve içindeki {1} kayıt silinsin mi?',
  'Share {0}': '{0} defterini paylaş', 'No access': 'Erişim yok', 'Can view': 'Görebilir', 'Can edit': 'Düzenleyebilir', 'Full control': 'Tam yetki',
  'There is nobody else to share with yet.': 'Henüz paylaşılacak başka kullanıcı yok.',
  'Pin a server on the entries': 'Kayıtlara sunucu sabitle',
  'Entries that are a bare ID get the server address and key added, so the RustDesk app connects through that server even while you are signed in.': 'Yalnız ID olan kayıtlara sunucu adresi ve anahtarı eklenir; böylece RustDesk uygulaması hesabın açıkken de o sunucu üzerinden bağlanır.',
  'Pin on {0} entries': '{0} kayda sabitle', 'All entries already carry a server.': 'Tüm kayıtlarda zaten sunucu var.',
  'Online': 'Çevrimiçi', 'Offline': 'Çevrimdışı', 'Last seen {0}': 'Son görülme {0}', 'never': 'hiç', 'just now': 'az önce',
  '{0} min ago': '{0} dk önce', '{0} h ago': '{0} sa önce', '{0} d ago': '{0} gün önce',
  'No device has reported to this server yet': 'Bu sunucuya henüz cihaz bildirim yapmadı',
  'Devices appear here once RustDesk on them uses this server as API server.': 'Üzerindeki RustDesk bu sunucuyu API sunucusu olarak kullanınca cihazlar burada görünür.',
  'Add to address book': 'Adres defterine ekle', 'Forget': 'Unut', 'Forget {0}? It comes back when it reports again.': '{0} unutulsun mu? Yeniden bildirim yapınca geri gelir.',
  'Owner': 'Sahibi', 'Address book': 'Adres defteri', 'Add': 'Ekle', 'Added': 'Eklendi',
  'New user': 'Yeni kullanıcı', 'Administrator': 'Yönetici', 'Disabled': 'Devre dışı', 'E-mail': 'E-posta', 'Display name': 'Görünen ad',
  'Edit user': 'Kullanıcıyı düzenle', 'Set password': 'Parola belirle', 'New password': 'Yeni parola', 'At least 8 characters.': 'En az 8 karakter.',
  'Delete the user {0}? Their address books are deleted too.': '{0} kullanıcısı silinsin mi? Adres defterleri de silinir.',
  'Leave empty for an account that signs in with a provider only.': 'Yalnız sağlayıcıyla giriş yapacak hesap için boş bırak.',
  'No password': 'Parolası yok', 'Signed-in apps and browsers': 'Giriş yapılmış uygulamalar ve tarayıcılar', 'Everyone': 'Herkes', 'Mine': 'Benimkiler',
  'Web console': 'Web konsolu', 'RustDesk app': 'RustDesk uygulaması', 'This browser': 'Bu tarayıcı', 'Sign out this session': 'Bu oturumu kapat', 'Last used {0}': 'Son kullanım {0}',
  'Connections': 'Bağlantılar', 'File transfers': 'Dosya aktarımları', 'Device': 'Cihaz', 'From': 'Bağlanan', 'Started': 'Başlangıç', 'Duration': 'Süre',
  'Path': 'Yol', 'Time': 'Zaman', 'ongoing': 'sürüyor', 'No connections recorded yet': 'Henüz bağlantı kaydı yok', 'No file transfers recorded yet': 'Henüz dosya aktarımı kaydı yok',
  'Older': 'Daha eski', 'Newer': 'Daha yeni', 'Server': 'Sunucu', 'Relay server': 'Aktarma sunucusu', 'Public key': 'Açık anahtar',
  'Public address of this console': 'Bu konsolun dış adresi', 'Shown to users and used to build the client configuration.': 'Kullanıcılara gösterilir ve istemci yapılandırmasını oluşturmak için kullanılır.',
  'Client configuration': 'İstemci yapılandırması', 'Paste this into RustDesk under Settings, Network, ID/Relay server, Import.': 'Bunu RustDesk\'te Ayarlar, Ağ, ID/Aktarma sunucusu, İçe aktar bölümüne yapıştır.',
  'Sign-in providers': 'Giriş sağlayıcıları', 'Add provider': 'Sağlayıcı ekle', 'Issuer': 'Yayıncı (issuer)', 'Client ID': 'İstemci kimliği', 'Client secret': 'İstemci gizli anahtarı',
  'Leave empty to keep the stored secret.': 'Kayıtlı gizli anahtarı korumak için boş bırak.', 'Create accounts for new people who sign in': 'Giriş yapan yeni kişiler için hesap aç',
  'Sign people in to the account that has their verified e-mail address': 'Kişileri, doğrulanmış e-posta adresini taşıyan hesaba giriş yaptır',
  'Only for a provider you trust to verify addresses, such as your own directory. Administrators are never found this way: they link the sign-in themselves, under Settings.': 'Yalnız adresleri doğruladığına güvendiğin bir sağlayıcıda aç, örneğin kendi dizininde. Yöneticiler bu yolla hiç bulunmaz: girişi Ayarlar’dan kendileri bağlar.',
  'This account still has the password it was created with. Choose your own to continue.': 'Bu hesap hâlâ oluşturulduğu parolayı kullanıyor. Devam etmek için kendi parolanı belirle.',
  'Redirect address to register at the provider': 'Sağlayıcıya kaydedilecek yönlendirme adresi', 'No provider configured': 'Sağlayıcı ayarlanmadı',
  'Delete the provider {0}? People linked through it lose that sign-in.': '{0} sağlayıcısı silinsin mi? Onunla bağlı kişiler o girişi kaybeder.',
  'Your password': 'Parolan', 'Current password': 'Mevcut parola', 'Change password': 'Parolayı değiştir', 'Password changed': 'Parola değişti', 'Saved': 'Kaydedildi',
  'Language': 'Dil', 'devices': 'cihaz', 'online': 'çevrimiçi', 'users': 'kullanıcı', 'address book entries': 'adres defteri kaydı', 'Overview': 'Genel durum',
  'All address books': 'Tüm adres defterleri',
  'Copy to another address book': 'Başka deftere kopyala', 'Copy': 'Kopyala', 'Remove {0} entries from this address book?': '{0} kayıt bu adres defterinden kaldırılsın mı?',
  'Add tags': 'Etiket ekle', 'Remove tags': 'Etiket kaldır', 'Change tags of {0} entries': '{0} kaydın etiketlerini değiştir', 'This address book has no tags yet.': 'Bu defterde henüz etiket yok.',
  'Saved passwords are not copied. Tags the other book does not have are left out.': 'Kayıtlı parolalar kopyalanmaz. Diğer defterde olmayan etiketler atlanır.', '{0} copied': '{0} kopyalandı', 'Export': 'Dışa aktar',
  'Select': 'Seç', '{0} selected': '{0} seçili', 'Add {0} devices to an address book': '{0} cihazı adres defterine ekle', 'Devices that are already in the book are skipped.': 'Defterde zaten olan cihazlar atlanır.',
  '{0} added, {1} already there': '{0} eklendi, {1} zaten vardı', 'Forget {0} devices? They come back when they report again.': '{0} cihaz unutulsun mu? Yeniden bildirim yapınca geri gelirler.',
  'Clear': 'Temizle', 'Everyone in {0}': '{0} grubundaki herkes', 'People': 'Kişiler',
  'Sign out apps not used for (days)': 'Şu kadar gün kullanılmayan uygulamaların oturumunu kapat', 'Empty never signs them out.': 'Boş bırakılırsa hiç kapatılmaz.',
  'Server commands': 'Sunucu komutları', 'ID server (hbbs)': 'ID sunucusu (hbbs)', 'Relay server (hbbr)': 'Aktarma sunucusu (hbbr)', 'Run': 'Çalıştır', 'Command': 'Komut',
  'Type h to list the commands the server accepts. Works when hbbs and hbbr run on this machine.': 'Sunucunun kabul ettiği komutları görmek için h yaz. hbbs ve hbbr bu makinede çalışıyorsa çalışır.',
  'Groups': 'Gruplar', 'New group': 'Yeni grup', 'Edit group': 'Grubu düzenle', 'No group': 'Grup yok', 'Shared group': 'Paylaşımlı grup', 'Members see each other\'s devices in the RustDesk app': 'Üyeler RustDesk uygulamasında birbirinin cihazlarını görür',
  'In a regular group everybody sees only their own devices.': 'Normal grupta herkes yalnız kendi cihazlarını görür.', '{0} members': '{0} üye', 'Delete the group {0}? Its members stay, without a group.': '{0} grubu silinsin mi? Üyeleri grupsuz kalır.',
  'No groups yet': 'Henüz grup yok',
  'Two-step sign-in': 'İki adımlı giriş', 'On': 'Açık', 'Off': 'Kapalı', 'Turn on': 'Aç', 'Turn off': 'Kapat', 'Code': 'Kod', 'Code from your authenticator app': 'Doğrulama uygulamandaki kod',
  'Add this key to an authenticator app, then enter the code it shows.': 'Bu anahtarı bir doğrulama uygulamasına ekle, sonra gösterdiği kodu gir.', 'Open in authenticator app': 'Doğrulama uygulamasında aç',
  'Besides your password, signing in will ask for a code from your phone. Sign-in through a provider is not affected.': 'Girişte parolana ek olarak telefonundaki kod sorulur. Sağlayıcıyla giriş bundan etkilenmez.',
  'Two-step sign-in is on': 'İki adımlı giriş açık', 'Two-step sign-in is off': 'İki adımlı giriş kapalı', 'Reset two-step sign-in': 'İki adımlı girişi sıfırla', 'Two-step': 'İki adımlı',
  'Ways to sign in': 'Giriş yöntemleri', 'Linked': 'Bağlı', 'Link': 'Bağla', 'Unlink': 'Bağlantıyı kaldır', 'Not linked': 'Bağlı değil',
  'For GitHub use the issuer https://github.com.': 'GitHub için yayıncı olarak https://github.com yaz.',
  'API tokens': 'API token\'ları', 'New API token': 'Yeni API token\'ı', 'For scripts and for rustdesk --assign. The token is shown once.': 'Betikler ve rustdesk --assign için. Token yalnız bir kez gösterilir.',
  'Copy the token now. It cannot be shown again.': 'Token\'ı şimdi kopyala. Bir daha gösterilemez.', 'Done': 'Tamam', 'No API token yet': 'Henüz API token\'ı yok', 'Revoke': 'İptal et',
  'Sign-ins': 'Girişler', 'Alarms': 'Alarmlar', 'Result': 'Sonuç', 'Signed in': 'Giriş yapıldı', 'Refused': 'Reddedildi', 'Method': 'Yöntem', 'Event': 'Olay', 'Details': 'Ayrıntı',
  'No sign-ins recorded yet': 'Henüz giriş kaydı yok', 'No alarms. Devices report blocked addresses and repeated failed attempts here.': 'Alarm yok. Cihazlar engellenen adresleri ve yinelenen başarısız denemeleri buraya bildirir.',
  'Blocked by the address whitelist': 'Adres beyaz listesi engelledi', 'More than 30 failed attempts': '30\'dan fazla başarısız deneme', 'Six failed attempts within a minute': 'Bir dakikada altı başarısız deneme',
  'Repeated attempts from one IPv6 range': 'Tek IPv6 aralığından yinelenen denemeler', 'Terminal sign-in attempts throttled': 'Terminal giriş denemeleri yavaşlatıldı', 'Too many terminal sign-ins at once': 'Aynı anda çok fazla terminal girişi',
  'Session went beyond its permission': 'Oturum iznini aştı', 'Blocked by the ID whitelist': 'ID beyaz listesi engelledi', 'Security event {0}': 'Güvenlik olayı {0}',
  'Set owner': 'Sahibini belirle', 'Nobody': 'Kimse', 'Set group': 'Grubu belirle', 'Group': 'Grup', 'Devices with the same group name are listed together in the RustDesk app.': 'Aynı grup adındaki cihazlar RustDesk uygulamasında birlikte listelenir.',
  'End session {0}': '{0} numaralı oturumu sonlandır', 'The device closes the session within a few seconds.': 'Cihaz oturumu birkaç saniye içinde kapatır.', '{0} active': '{0} etkin',
  'Devices and logs': 'Cihazlar ve kayıtlar', 'Let installations enrol themselves': 'Kurulumlar kendini kaydedebilsin',
  'A custom RustDesk client can name its owner, group and address book (preset options). Leave off unless you deploy such clients.': 'Özel bir RustDesk istemcisi sahibini, grubunu ve adres defterini bildirebilir (preset seçenekleri). Böyle istemciler dağıtmıyorsan kapalı bırak.',
  'Keep logs for (days)': 'Kayıtları sakla (gün)', 'Empty keeps them forever.': 'Boş bırakılırsa süresiz saklanır.',
  'Options sent to every device': 'Tüm cihazlara gönderilen ayarlar', 'One option per line as name=value. An empty value removes the option on the devices.': 'Her satıra bir ayar: ad=değer. Boş değer, ayarı cihazlarda kaldırır.',
  'Search all address books': 'Tüm adres defterlerinde ara', 'Search devices': 'Cihazlarda ara', 'Searching the other address books…': 'Diğer adres defterlerinde aranıyor…', 'Open': 'Aç',
  'Hide the side panel': 'Yan paneli gizle', 'Show the side panel': 'Yan paneli göster', 'Hide address books and tags': 'Adres defterlerini ve etiketleri gizle', 'Show address books and tags': 'Adres defterlerini ve etiketleri göster',
  'Remote desktop': 'Uzak masaüstü', 'File transfer': 'Dosya aktarımı', 'View camera': 'Kamerayı görüntüle', 'Terminal': 'Terminal', 'TCP tunnel': 'TCP tüneli',
  'Remote desktop through the relay': 'Aktarma sunucusu üzerinden uzak masaüstü', 'Copy link': 'Bağlantı linkini kopyala',
  'All': 'Tümü', 'Sort': 'Sırala', 'As added': 'Eklenme sırası', 'Online first': 'Önce çevrimiçi', 'Last seen': 'Son görülme', '{0} entries': '{0} kayıt', '1 entry': '1 kayıt', '{0} online': '{0} çevrimiçi',
  'Ask ID servers which devices are online': 'Hangi cihazların çevrimiçi olduğunu ID sunucularına sor',
  'For the dots in the address books this server asks the ID server of each entry, also the servers of other fleets. Off, only devices that report to this server show a state.': 'Adres defterlerindeki durum noktaları için bu sunucu her kaydın ID sunucusuna sorar; başka filoların sunucularına da. Kapalıyken yalnız bu sunucuya bildirim yapan cihazların durumu görünür.',
  'Date and time': 'Tarih ve saat', 'Date format': 'Tarih biçimi', 'Time zone': 'Saat dilimi', 'Automatic': 'Otomatik', 'This device ({0})': 'Bu cihaz ({0})',
  'Both are kept in this browser and apply to every date the console shows.': 'İkisi de bu tarayıcıda saklanır ve konsolun gösterdiği tüm tarihlere uygulanır.',
  'Choose a password for the account {0}.': '{0} hesabı için bir parola belirle.',
  'Repeat the password': 'Parolayı yinele',
  'The two passwords differ.': 'İki parola birbirinden farklı.',
  'Save and sign in': 'Kaydet ve giriş yap',
  'Use my {0} account instead': 'Bunun yerine {0} hesabımı kullan',
  'Password saved. Sign in with it.': 'Parola kaydedildi. Onunla giriş yap.',
  'Go to the sign-in page': 'Giriş sayfasına git',
  'Invite or reset link': 'Davet ya da sıfırlama bağlantısı',
  'Withdraw the link': 'Bağlantıyı geri çek',
  'Link withdrawn': 'Bağlantı geri çekildi',
  'Link for {0}': '{0} için bağlantı',
  'Make the link': 'Bağlantıyı oluştur',
  'Invited': 'Davet edildi',
  'Ended': 'Sona erdi',
  'Until {0}': '{0} tarihine kadar',
  'With this link the person chooses their own password, or links their sign-in provider. It works once.': 'Kişi bu bağlantıyla kendi parolasını belirler ya da giriş sağlayıcısını bağlar. Bağlantı bir kez çalışır.',
  'Works once, until {0}. Pass it on over a channel you trust: whoever opens it first gets the account.': 'Bir kez ve {0} tarihine kadar çalışır. Güvendiğin bir kanaldan ilet: bağlantıyı ilk açan hesabı alır.',
  'Sent to {0}.': '{0} adresine gönderildi.',
  'Could not send the e-mail: {0}': 'E-posta gönderilemedi: {0}',
  'Valid for': 'Geçerlilik süresi',
  '1 day': '1 gün',
  '3 days': '3 gün',
  '7 days': '7 gün',
  'No link': 'Bağlantı yok',
  'Invite link': 'Davet bağlantısı',
  'For an administrator the link is valid for one day at most.': 'Yönetici için bağlantı en çok bir gün geçerlidir.',
  'Send the link by e-mail': 'Bağlantıyı e-postayla gönder',
  'Leave empty and let the person choose it through the invite link.': 'Boş bırak; kişi davet bağlantısıyla kendisi belirlesin.',
  'View': 'Görüntüle',
  'Account ends on': 'Hesabın sona ereceği gün',
  'Empty for an account without an end. From that day on the account cannot sign in. Not for administrators.': 'Sonu olmayan hesap için boş bırak. O günden sonra hesap giriş yapamaz. Yöneticiler için kullanılamaz.',
  'Changes': 'Değişiklikler',
  'No changes recorded yet': 'Henüz değişiklik kaydedilmedi',
  'Who': 'Kim',
  'What': 'Ne',
  'Account created': 'Hesap açıldı',
  'Account changed': 'Hesap değişti',
  'Account deleted': 'Hesap silindi',
  'Password set': 'Parola belirlendi',
  'Invite link made': 'Davet bağlantısı oluşturuldu',
  'Invite link withdrawn': 'Davet bağlantısı geri çekildi',
  'Invite link used': 'Davet bağlantısı kullanıldı',
  'Two-step sign-in changed': 'İki adımlı giriş değişti',
  'Sign-in provider linked or unlinked': 'Giriş sağlayıcısı bağlandı ya da ayrıldı',
  'Group saved': 'Grup kaydedildi',
  'Group deleted': 'Grup silindi',
  'Address book created': 'Adres defteri oluşturuldu',
  'Address book changed': 'Adres defteri değişti',
  'Address book deleted': 'Adres defteri silindi',
  'Sharing changed': 'Paylaşım değişti',
  'Device changed': 'Cihaz değişti',
  'Device forgotten': 'Cihaz unutuldu',
  'Session on a device ended': 'Cihazdaki oturum sonlandırıldı',
  'Sign-in ended': 'Giriş sonlandırıldı',
  'API token created': 'API token’ı oluşturuldu',
  'Settings changed': 'Ayarlar değişti',
  'Sign-in provider saved': 'Giriş sağlayıcısı kaydedildi',
  'Sign-in provider deleted': 'Giriş sağlayıcısı silindi',
  'Server command run': 'Sunucu komutu çalıştırıldı',
  'Test e-mail sent': 'Deneme e-postası gönderildi',
  'Only for e-mail addresses at these domains': 'Yalnız bu alan adlarındaki e-posta adresleri için',
  'Group for the accounts it creates': 'Açtığı hesapların grubu',
  'Limits the two options above, for example example.com. Empty: every address the provider verified. A sign-in that someone linked themselves, or through an invite link, always works.': 'Yukarıdaki iki seçeneği sınırlar, örneğin example.com. Boş: sağlayıcının doğruladığı her adres. Kişinin kendi bağladığı ya da davet bağlantısıyla bağlanan giriş her zaman çalışır.',
  'Outgoing e-mail': 'Giden e-posta',
  'Mail server': 'E-posta sunucusu',
  'Port': 'Port',
  'Connection': 'Bağlantı',
  'STARTTLS (usual, port 587)': 'STARTTLS (yaygın, port 587)',
  'TLS from the start (port 465)': 'Baştan TLS (port 465)',
  'Not encrypted (a mail server on this machine)': 'Şifresiz (bu makinedeki e-posta sunucusu)',
  'User name': 'Kullanıcı adı',
  'Sender address': 'Gönderen adresi',
  'Leave empty to keep the stored password.': 'Kayıtlı parolayı korumak için boş bırak.',
  'Send a test message': 'Deneme iletisi gönder',
  'Test message sent': 'Deneme iletisi gönderildi',
  'Optional. With it, invite links can be mailed; without it you pass them on yourself. The password is stored as plain text on this server. Leave the mail server empty to switch it off.': 'İsteğe bağlı. Açıkken davet bağlantıları e-postayla gönderilebilir; kapalıyken kendin iletirsin. Parola bu sunucuda düz metin olarak saklanır. Kapatmak için e-posta sunucusunu boş bırak.',
  'Address for the test': 'Deneme için adres',
  'Target': 'Hedef',
  'Updates': 'Güncellemeler', 'Loading…': 'Yükleniyor…', 'Check for updates': 'Güncellemeleri denetle', 'Update now': 'Şimdi güncelle',
  'This server runs {0}.': 'Bu sunucuda {0} çalışıyor.', '{0} is available.': '{0} çıktı.', 'What changed': 'Neler değişti',
  'This is the newest release.': 'Bu en yeni sürüm.', 'An update is starting…': 'Güncelleme başlıyor…', 'Updating to {0}…': '{0} sürümüne güncelleniyor…',
  'Last update: from {0} to {1}, {2}.': 'Son güncelleme: {0} → {1}, {2}.', 'The last update failed ({0}): {1}': 'Son güncelleme başarısız oldu ({0}): {1}',
  'Update to {0} now? The server restarts, and the console is back after a minute or so.': 'Şimdi {0} sürümüne güncellensin mi? Sunucu yeniden başlar, konsol bir dakika kadar sonra geri gelir.',
  'Updating to {0}. This page reloads when the server is back.': '{0} sürümüne güncelleniyor. Sunucu geri gelince bu sayfa yenilenir.',
  'The server did not come back with {0} in three minutes. The updater writes to its log: journalctl -u rustdesk-api-lite-update': 'Sunucu üç dakika içinde {0} ile geri gelmedi. Güncelleyicinin kaydına bak: journalctl -u rustdesk-api-lite-update',
  'Updates from the console are not set up on this server. Run the install script again to set them up; it updates the server as well.': 'Bu sunucuda konsoldan güncelleme kurulu değil. Kurmak için kurulum betiğini yeniden çalıştır; sunucuyu da günceller.',
  'This server runs in a container. To update it, pull the new image and create the container again.': 'Bu sunucu bir konteynerde çalışıyor. Güncellemek için yeni imajı çekip konteyneri yeniden oluştur.',
  'This build is not a release, so it is not updated from here. Install a release with the install script.': 'Bu derleme bir sürüm değil, buradan güncellenmez. Kurulum betiğiyle bir sürüm kur.',
  'Update started': 'Güncelleme başlatıldı',
  'Default password': 'Varsayılan parola', 'Offered by the app for entries of this book that have no password of their own. Stored as plain text.': 'Bu defterde kendi parolası olmayan kayıtlar için uygulamanın kullandığı parola. Düz metin saklanır.', 'Version {0}': 'Sürüm {0}', 'More': 'Diğer', 'Sign-in': 'Giriş', 'Role': 'Rol', 'User': 'Kullanıcı',
};
let lang = localStorage.getItem('rdl-lang') || ((navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en');
function t(s, ...a) {
  const out = (lang === 'tr' && TR[s]) || s;
  return out.replace(/\{(\d)\}/g, (_, i) => a[i] ?? '');
}

// ---------- small DOM helpers ----------
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'open') el[k] = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter(k => k != null && k !== false));
  return el;
}
const ICONS = {
  books: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/><path d="M9 8h6"/>',
  devices: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
  sessions: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  logs: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M9 8h3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  more: '<circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  out: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
  tiles: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  side: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  go: '<path d="M5 12h13M12.5 6l6 6-6 6"/>',
  // platform glyphs (own drawings, not vendor logos)
  windows: '<path d="M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z"/>',
  mac: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/><path d="M10 19l.5-3M14 19l-.5-3"/>',
  linux: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/>',
  android: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  unknown: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
};
function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ICONS[name] || ICONS.unknown;
  return s;
}
function platformIcon(p) {
  p = (p || '').toLowerCase();
  return icon(p.includes('win') ? 'windows' : p.includes('mac') || p.includes('ios') ? 'mac' : p.includes('linux') ? 'linux' : p.includes('android') ? 'android' : 'unknown');
}
function hash(s) { let x = 7; for (const c of String(s)) x = (x * 31 + c.codePointAt(0)) >>> 0; return x; }
const peerColor = (id, platform) => `hsl(${hash(id + '|' + (platform || '')) % 360} 52% 44%)`;
const PALETTE = [0xFFE5484D, 0xFFF76B15, 0xFFFFB224, 0xFF46A758, 0xFF12A594, 0xFF00A2C7, 0xFF0071FF, 0xFF5B5BD6, 0xFF8E4EC6, 0xFFD6409F, 0xFF8D8D8D, 0xFF5F6D7E];
const tagColor = tg => '#' + (((tg.color ? tg.color : PALETTE[hash(tg.name) % PALETTE.length]) >>> 0) & 0xFFFFFF).toString(16).padStart(6, '0');

function toast(msg) {
  document.querySelector('.toast')?.remove();
  const el = h('div', { class: 'toast', role: 'status' }, msg);
  document.body.append(el);
  setTimeout(() => el.remove(), 2600);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast(t('Copied')); } catch { prompt(t('Copy'), text); }
}
function ago(ts) {
  if (!ts) return t('never');
  const s = Math.max(0, Date.now() / 1000 - ts);
  if (s < 90) return t('just now');
  if (s < 3600) return t('{0} min ago', Math.round(s / 60));
  if (s < 86400) return t('{0} h ago', Math.round(s / 3600));
  return t('{0} d ago', Math.round(s / 86400));
}
// Dates follow the viewer: a format and a time zone chosen in the settings, kept in this browser.
// Without a choice the format follows the language of the console and the zone is the device's.
let dateFmt = localStorage.getItem('rdl-date') || 'auto', timeZone = localStorage.getItem('rdl-tz') || '';
function when(ts, fmt = dateFmt) {
  if (!ts) return '';
  const d = new Date(ts * 1000), tz = timeZone || undefined;
  try {
    if (fmt === 'auto') return d.toLocaleString(lang === 'tr' ? 'tr-TR' : undefined, { dateStyle: 'short', timeStyle: 'short', timeZone: tz });
    const part = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: tz }).formatToParts(d).map(x => [x.type, x.value]));
    if (fmt === 'iso') return `${part.year}-${part.month}-${part.day} ${part.hour}:${part.minute}`;
    if (fmt === 'mdy') return `${part.month}/${part.day}/${part.year} ${part.hour % 12 || 12}:${part.minute} ${part.hour < 12 ? 'AM' : 'PM'}`;
    return `${part.day}.${part.month}.${part.year} ${part.hour}:${part.minute}`;
  } catch { return d.toLocaleString(); } // a time zone name this browser does not know
}
function span(sec) {
  if (sec < 60) return sec + ' s';
  if (sec < 3600) return Math.round(sec / 60) + ' min';
  return (sec / 3600).toFixed(1) + ' h';
}

// RustDesk IDs may carry their own server: 123456789@host?key=abc
function splitId(full) {
  const m = /^([^@]+)@([^?]+)(?:\?key=(.*))?$/.exec(full || '');
  return m ? { id: m[1], server: m[2], key: m[3] || '' } : { id: full || '', server: '', key: '' };
}
const joinId = p => p.server ? `${p.id}@${p.server}${p.key ? '?key=' + p.key : ''}` : p.id;
const fmtId = id => /^\d+$/.test(id) ? id.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : id;

// ---------- API ----------
async function api(method, path, body) {
  const res = await fetch(API + path, {
    method, credentials: 'same-origin',
    headers: { 'X-RDL': '1', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch { /* empty body */ }
  if (res.status === 401 && state.user) { state.user = null; render(); }
  if (!res.ok) throw Object.assign(new Error(data.error || res.statusText), { data });
  return data;
}

// ---------- menus and dialogs ----------
function menu(anchor, items) {
  document.querySelector('.menu')?.remove();
  const el = h('div', { class: 'menu', role: 'menu' }, items.filter(Boolean).map(it => it === '-' ? h('hr') :
    h('button', { type: 'button', role: 'menuitem', class: it.danger && 'danger', onclick: () => { el.remove(); it.run(); } }, it.label)));
  document.body.append(el);
  const r = anchor.getBoundingClientRect();
  el.style.top = Math.max(8, Math.min(r.bottom + 4, innerHeight - el.offsetHeight - 8)) + 'px';
  el.style.left = Math.max(8, Math.min(r.right - el.offsetWidth, innerWidth - el.offsetWidth - 8)) + 'px';
  const close = e => { if (!el.contains(e.target)) { el.remove(); removeEventListener('pointerdown', close, true); } };
  setTimeout(() => addEventListener('pointerdown', close, true));
  el.querySelector('button')?.focus();
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { el.remove(); anchor.focus(); } });
}
// dialog(title, body nodes, onSave(formData) -> may throw, options); resolves true when saved.
function dialog(title, body, onSave, { save = t('Save'), danger = false } = {}) {
  return new Promise(resolve => {
    let done = false;
    // Resolve directly instead of waiting for the dialog's "close" event, which
    // some embedded browsers deliver late or not at all.
    const finish = ok => { if (done) return; done = true; if (d.open) d.close(); d.remove(); resolve(ok); };
    const err = h('div', { class: 'err', role: 'alert' });
    const submit = h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), type: 'submit' }, save);
    const form = h('form', { method: 'dialog', onsubmit: async e => {
      e.preventDefault();
      submit.disabled = true;
      try { await onSave(new FormData(form), form); finish(true); } catch (ex) { err.textContent = ex.message; submit.disabled = false; }
    } }, h('h2', null, title), h('div', { class: 'body' }, body, err),
    h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => finish(false) }, t('Cancel')), submit));
    const d = h('dialog', null, form);
    d.addEventListener('cancel', e => { e.preventDefault(); finish(false); });
    d.addEventListener('close', () => finish(false));
    document.body.append(d);
    d.showModal();
  });
}
const confirmBox = (text, label) => dialog(text, [], async () => {}, { save: label, danger: true });
const field = (label, input, hint) => h('label', { class: 'field' }, h('span', null, label), input, hint && h('small', null, hint));
const text = (name, value = '', extra = {}) => h('input', { type: 'text', name, value, autocomplete: 'off', ...extra });

// ---------- shell ----------
const NAV = [
  { id: 'books', label: 'Address books' }, { id: 'devices', label: 'Devices' }, { id: 'users', label: 'Users', admin: true },
  { id: 'sessions', label: 'Sessions' }, { id: 'logs', label: 'Logs' }, { id: 'settings', label: 'Settings' },
];
const route = () => { const [view, arg] = location.hash.replace(/^#\/?/, '').split('/'); return { view: view || 'books', arg: arg && decodeURIComponent(arg) }; };
const go = (view, arg) => { location.hash = '#/' + view + (arg ? '/' + encodeURIComponent(arg) : ''); };

async function render() {
  const app = document.getElementById('app');
  document.documentElement.lang = lang;
  const { view, arg } = route();
  if (view === 'invite' && arg) { app.replaceChildren(await inviteView(arg)); return; }
  if (!state.user) { app.replaceChildren(loginView()); return; }
  if (state.user.must_change_password) { app.replaceChildren(passwordGate()); return; }
  const items = NAV.filter(n => !n.admin || state.user.is_admin);
  // The side pane folds down to a rail of icons; the choice is kept in this browser.
  const rail = localStorage.getItem('rdl-side') === '1';
  const link = n => h('a', { href: '#/' + n.id, class: view === n.id && 'on', 'aria-current': view === n.id && 'page', title: rail && t(n.label) }, icon(n.id), h('span', null, t(n.label)));
  const sideLabel = rail ? t('Show the side panel') : t('Hide the side panel');
  const main = h('main', null);
  app.replaceChildren(h('div', { class: 'shell' + (rail ? ' rail' : '') },
    h('aside', { class: 'side' },
      h('div', { class: 'side-top' }, brandMark(),
        h('button', { class: 'icon-btn', title: sideLabel, 'aria-label': sideLabel, 'aria-expanded': String(!rail), onclick: () => { localStorage.setItem('rdl-side', rail ? '0' : '1'); render(); } }, icon('side'))),
      h('button', { class: 'find', type: 'button', title: t('Search all address books'), onclick: focusSearch }, icon('search'), h('span', null, t('Search')), h('kbd', null, '/')),
      serverCard(),
      h('nav', { class: 'nav', 'aria-label': 'Main' }, items.map(link)),
      h('div', { class: 'me' }, h('div', { class: 'avatar' }, (state.user.username[0] || '?').toUpperCase()),
        h('div', { class: 'grow' }, h('div', { class: 'trunc' }, state.user.display_name || state.user.username), h('div', { class: 'sub muted trunc' }, state.user.is_admin ? t('Administrator') : state.user.email)),
        h('button', { class: 'icon-btn', title: t('Sign out'), 'aria-label': t('Sign out'), onclick: signOut }, icon('out')))),
    main,
    h('nav', { class: 'tabbar', 'aria-label': 'Main' }, items.filter(n => n.id !== 'sessions').map(link))));
  const views = { books: booksView, devices: devicesView, users: usersView, sessions: sessionsView, logs: logsView, settings: settingsView };
  try { await (views[view] || booksView)(main); } catch (ex) { main.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'empty' }, h('b', null, ex.message)))); }
}
function serverCard() {
  const c = state.overview?.client;
  if (!c) return null;
  return h('section', { class: 'server' }, h('h2', null, t('Your server')),
    h('div', { class: 'kv' }, h('span', null, t('ID server')), h('b', null, c.id_server || t('Not set yet'))),
    c.key && h('div', { class: 'kv' }, h('span', null, t('Key')), h('b', { class: 'mono' }, c.key)),
    c.encoded && h('button', { class: 'btn small', onclick: () => copy(c.encoded) }, t('Copy client configuration')));
}
// The link the RustDesk app opens for an id such as 123, 123@host or 123@host?key=K.
// The app reads the query like a web form, where a bare "+" is a space, and server keys
// are base64 with "+" in them, so the values are percent-encoded.
// mode is one of the app's link commands (file-transfer, view-camera, terminal, port-forward, rdp).
function connectURL(id, mode = 'connect', relay = false) {
  const q = id.indexOf('?');
  const params = (q < 0 ? [] : id.slice(q + 1).split('&')).map(kv => {
    const i = kv.indexOf('=');
    return i < 0 ? kv : kv.slice(0, i + 1) + encodeURIComponent(kv.slice(i + 1));
  });
  if (relay) params.push('relay=1');
  return 'rustdesk://' + (mode === 'connect' ? '' : mode + '/') + (q < 0 ? id : id.slice(0, q)) + (params.length ? '?' + params.join('&') : '');
}
const openInApp = (id, mode, relay) => { location.href = connectURL(id, mode, relay); };
const onPhone = /android|iphone|ipad/i.test(navigator.userAgent);
// Menu entries for everything the RustDesk app can open for a device.
function connectItems(id, platform) {
  return [
    { label: t('Remote desktop'), run: () => openInApp(id) },
    { label: t('File transfer'), run: () => openInApp(id, 'file-transfer') },
    { label: t('View camera'), run: () => openInApp(id, 'view-camera') },
    { label: t('Terminal'), run: () => openInApp(id, 'terminal') },
    !onPhone && { label: t('TCP tunnel'), run: () => openInApp(id, 'port-forward') },
    // The app offers RDP only from Windows to Windows.
    /win/i.test(navigator.userAgent) && /win/i.test(platform || '') && { label: 'RDP', run: () => openInApp(id, 'rdp') },
    { label: t('Remote desktop through the relay'), run: () => openInApp(id, 'connect', true) },
    '-',
    { label: t('Copy ID'), run: () => copy(id) },
    { label: t('Copy link'), run: () => copy(connectURL(id)) },
  ];
}
// A row of buttons of which one is on.
function seg(cur, opts, onPick) {
  const el = h('div', { class: 'seg', role: 'group' });
  const draw = () => el.replaceChildren(...opts.map(([v, l]) => h('button', { type: 'button', class: cur === v && 'on', 'aria-pressed': String(cur === v), onclick: () => { cur = v; draw(); onPick(v); } }, l)));
  draw();
  return el;
}
// Search lives in the address book view and covers every book and the devices;
// "/" or Ctrl/Cmd+K jumps to it from anywhere.
function focusSearch() {
  const box = document.querySelector('.toolbar .search');
  if (route().view === 'books' && box) { box.focus(); box.select(); return; }
  ab.focus = true;
  go('books');
}
addEventListener('keydown', e => {
  if (!state.user || document.querySelector('dialog[open]')) return;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
  if ((e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); focusSearch(); }
});

function brandMark() {
  return h('div', { class: 'brand' }, h('span', { class: 'brand-mark' }, h('img', { src: '/icon.svg', alt: '' })), h('span', { class: 'brand-name trunc' }, 'RustDesk API Lite'));
}

async function signOut() { try { await api('POST', '/logout'); } catch { /* already gone */ } state.user = null; render(); }
async function afterLogin(user) {
  state.user = user;
  state.overview = null;
  if (!user.must_change_password) { try { state.overview = await api('GET', '/overview'); } catch { /* shown without it */ } }
  render();
}
// The account of the first start can do nothing until it has a password of its own.
function passwordGate() {
  const err = h('div', { class: 'err', role: 'alert' });
  const out = h('button', { class: 'btn', type: 'button', onclick: signOut }, t('Sign out'));
  out.style.marginTop = '8px';
  const form = h('form', { onsubmit: async e => {
    e.preventDefault();
    const f = new FormData(form);
    try {
      await api('POST', '/me/password', { current: f.get('current'), new: f.get('new') });
      afterLogin({ ...state.user, must_change_password: false, has_password: true });
    } catch (ex) { err.textContent = ex.message; }
  } },
    brandMark(),
    h('p', { class: 'muted', style: 'margin:0 0 14px' }, t('This account still has the password it was created with. Choose your own to continue.')),
    field(t('Current password'), h('input', { type: 'password', name: 'current', autocomplete: 'current-password', required: true, autofocus: true })),
    field(t('New password'), h('input', { type: 'password', name: 'new', autocomplete: 'new-password', minlength: 8, required: true }), t('At least 8 characters.')),
    err, h('button', { class: 'btn primary', type: 'submit' }, t('Change password')), out);
  return h('div', { class: 'login' }, form);
}
// The page behind an invite link: the person chooses a password of their own,
// or links their sign-in provider. The link's secret stays in the address
// fragment and travels only in request bodies.
async function inviteView(token) {
  const leave = () => { history.replaceState(null, '', '#/'); render(); };
  let info;
  try { info = await api('POST', '/invite/check', { token }); } catch (ex) {
    const home = h('button', { class: 'btn', type: 'button', onclick: leave }, t('Go to the sign-in page'));
    return h('div', { class: 'login' }, h('form', null, brandMark(), h('div', { class: 'err', role: 'alert', style: 'margin-bottom:14px' }, ex.message), home));
  }
  const err = h('div', { class: 'err', role: 'alert' });
  const form = h('form', { onsubmit: async e => {
    e.preventDefault();
    const f = new FormData(form);
    if (f.get('new') !== f.get('again')) { err.textContent = t('The two passwords differ.'); return; }
    try {
      const r = await api('POST', '/invite/accept', { token, password: f.get('new') });
      history.replaceState(null, '', '#/'); // the link is used up; it should not stay in the address bar
      if (r.user) return afterLogin(r.user);
      state.user = null; toast(t('Password saved. Sign in with it.')); render();
    } catch (ex) { err.textContent = ex.message; }
  } },
    brandMark(),
    h('p', { class: 'muted', style: 'margin:0 0 14px' }, t('Choose a password for the account {0}.', info.username)),
    field(t('New password'), h('input', { type: 'password', name: 'new', autocomplete: 'new-password', minlength: 8, required: true, autofocus: true }), t('At least 8 characters.')),
    field(t('Repeat the password'), h('input', { type: 'password', name: 'again', autocomplete: 'new-password', minlength: 8, required: true })),
    err, h('button', { class: 'btn primary', type: 'submit' }, t('Save and sign in')),
    info.providers.length ? h('div', { class: 'or' }, t('or')) : null,
    info.providers.map(p => h('button', { class: 'btn', type: 'button', style: 'margin-top:8px', onclick: async () => {
      try { location.href = (await api('POST', '/invite/provider', { token, provider: p })).url; } catch (ex) { err.textContent = ex.message; }
    } }, t('Use my {0} account instead', p[0].toUpperCase() + p.slice(1)))));
  return h('div', { class: 'login' }, form);
}
function loginView() {
  const err = h('div', { class: 'err', role: 'alert' });
  const code = field(t('Code from your authenticator app'), h('input', { type: 'text', name: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 7 }));
  code.classList.add('hide');
  const form = h('form', { onsubmit: async e => {
    e.preventDefault();
    const f = new FormData(form);
    try { afterLogin((await api('POST', '/login', { username: f.get('username'), password: f.get('password'), code: f.get('code') || '' })).user); } catch (ex) {
      err.textContent = ex.message;
      if (ex.data?.totp) { code.classList.remove('hide'); code.querySelector('input').focus(); }
    }
  } },
    brandMark(),
    field(t('Username'), h('input', { type: 'text', name: 'username', autocomplete: 'username', required: true, autofocus: true })),
    field(t('Password'), h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true })),
    code, err, h('button', { class: 'btn primary', type: 'submit' }, t('Sign in')),
    state.providers.length ? h('div', { class: 'or' }, t('or')) : null,
    state.providers.map(p => h('a', { class: 'btn', style: null, href: '/oidc/login?provider=' + encodeURIComponent(p), role: 'button' }, t('Continue with {0}', p[0].toUpperCase() + p.slice(1)))));
  for (const a of form.querySelectorAll('a.btn')) { a.style.display = 'block'; a.style.textAlign = 'center'; a.style.marginTop = '8px'; }
  return h('div', { class: 'login' }, form);
}

// ---------- address books ----------
const ab = { guid: null, tags: new Set(), q: '', sel: new Set(), mode: localStorage.getItem('rdl-view') || 'tiles', status: 'all', sort: localStorage.getItem('rdl-sort') || 'added', focus: false };
async function booksView(main) {
  const all = state.user.is_admin && localStorage.getItem('rdl-allbooks') === '1';
  const [{ address_books: books }, { devices }] = await Promise.all([api('GET', '/address-books' + (all ? '?all=1' : '')), api('GET', '/devices')]);
  const { arg } = route();
  const cur = books.find(b => b.guid === arg) || books.find(b => b.guid === ab.guid) || books[0];
  if (cur.guid !== ab.guid) { ab.guid = cur.guid; ab.tags = new Set(); ab.q = ''; ab.sel = new Set(); }
  const data = await api('GET', '/address-books/' + cur.guid);
  const book = data.book, canEdit = book.rule >= 2;
  const online = new Map(devices.map(d => [d.id, d.online]));
  const bookName = b => b.personal ? (b.owner_id === state.user.id ? t('My address book') : b.owner) : b.name;
  const reload = () => render();

  // Entries pinned to this very server are still ours: their state is known.
  const own = (state.overview?.client.id_server || '').replace(/:\d+$/, '');
  // What the entry's own ID server says wins; without an answer, a device on this server
  // still has the state it reports here itself, and anything else is unknown.
  const live = new Map(), asked = new Set();
  const stateOf = p => {
    if (live.has(p.id)) return live.get(p.id) ? 'on' : '';
    const s = splitId(p.id);
    return s.server && s.server.replace(/:\d+$/, '') !== own ? 'unknown' : online.get(s.id) ? 'on' : online.has(s.id) ? '' : 'unknown';
  };
  const askOnline = peers => {
    const ids = [...new Set(peers.map(p => p.id).filter(id => !asked.has(id)))];
    if (!ids.length) return;
    for (const id of ids) asked.add(id);
    api('POST', '/online', { ids }).then(r => {
      let changed = false;
      for (const [id, on] of Object.entries(r.online || {})) if (live.get(id) !== on) { live.set(id, on); changed = true; }
      if (changed && document.body.contains(results)) paint();
    }).catch(() => {});
  };
  const nameOf = p => (p.alias || splitId(p.id).id).toLowerCase();
  const byName = (a, b) => nameOf(a).localeCompare(nameOf(b), lang, { numeric: true });
  const rank = p => ['on', '', 'unknown'].indexOf(stateOf(p));
  const SORTS = {
    name: byName,
    id: (a, b) => splitId(a.id).id.localeCompare(splitId(b.id).id, 'en', { numeric: true }),
    status: (a, b) => rank(a) - rank(b) || byName(a, b),
    platform: (a, b) => (a.platform || '~').localeCompare(b.platform || '~') || byName(a, b),
  };
  // Tags used on entries but never given a colour still need to be shown and filterable.
  const withUsedTags = d => {
    const known = new Set(d.tags.map(x => x.name));
    for (const p of d.peers) for (const n of p.tags || []) if (!known.has(n)) { known.add(n); d.tags.push({ name: n, color: 0 }); }
    return d;
  };
  withUsedTags(data);
  // A search looks through every address book the account can read, and the devices.
  // The other books are fetched once, on the first search.
  let index = null, indexing = null;
  const loadIndex = () => indexing ||= api('GET', '/search-index' + (all ? '?all=1' : '')).then(r => { index = r.books.map(withUsedTags); }, () => { index = []; }).then(() => paint());
  const results = h('div', { class: 'results' }), count = h('span', { class: 'muted' }), tagChips = h('span', { class: 'chips' });
  const grid = kids => h('div', { class: 'tiles' + (ab.mode === 'list' ? ' as-list' : '') }, kids);
  const paint = () => {
    const q = ab.q.trim().toLowerCase();
    const pick = d => {
      const out = d.peers.filter(p => {
        const tags = p.tags || [];
        if (ab.tags.size && ![...ab.tags].every(x => tags.includes(x))) return false;
        if (ab.status !== 'all' && stateOf(p) !== (ab.status === 'on' ? 'on' : '')) return false;
        return !q || [p.id, p.alias, p.username, p.hostname, p.note, ...tags].some(v => String(v || '').toLowerCase().includes(q));
      });
      return SORTS[ab.sort] ? out.sort(SORTS[ab.sort]) : out;
    };
    askOnline(q && index ? [...data.peers, ...index.flatMap(d => d.peers)] : data.peers);
    const groups = [{ d: data, peers: pick(data) }];
    let found = [];
    if (q) {
      if (!index) loadIndex();
      for (const d of index || []) if (d.book.guid !== book.guid) groups.push({ d, peers: pick(d) });
      // Devices that report to this server but are in none of the books found.
      const listed = new Set(groups.flatMap(g => g.peers.map(p => splitId(p.id).id)));
      found = ab.tags.size ? [] : devices.filter(d => !listed.has(d.id) && (ab.status === 'all' || d.online === (ab.status === 'on'))
        && [d.id, d.hostname, d.username, d.os, d.user, d.group, d.note].some(v => String(v || '').toLowerCase().includes(q)));
    }
    const hits = groups.filter(g => g.peers.length);
    const total = hits.reduce((n, g) => n + g.peers.length, 0) + found.length;
    const up = hits.reduce((n, g) => n + g.peers.filter(p => stateOf(p) === 'on').length, 0) + found.filter(d => d.online).length;
    count.textContent = (total === 1 ? t('1 entry') : t('{0} entries', total)) + (up ? ', ' + t('{0} online', up) : '');
    const heading = (name, n, guid) => h('h2', { class: 'grp' }, h('span', { class: 'trunc' }, name), h('small', null, n),
      guid && h('button', { class: 'btn small', onclick: () => { ab.q = ''; go('books', guid); } }, t('Open')));
    results.replaceChildren(...[
      ...(q ? hits.flatMap(g => [heading(bookName(g.d.book), g.peers.length, g.d !== data && g.d.book.guid), grid(g.peers.map(p => peerTile(p, g.d)))])
        : hits.map(g => grid(g.peers.map(p => peerTile(p, g.d))))),
      ...(found.length ? [heading(t('Devices'), found.length), grid(found.map(deviceTile))] : []),
      q && !index && h('p', { class: 'muted searching' }, t('Searching the other address books…')),
    ].filter(Boolean));
    tagChips.replaceChildren(...[...ab.tags].map(n => h('button', { class: 'chip blue', type: 'button', title: t('Remove'), onclick: () => { ab.tags.delete(n); reload(); } }, n, ' \u00d7')));
    batchBar();
    empty.classList.toggle('hide', total > 0 || Boolean(q && !index));
    empty.replaceChildren(...(data.peers.length || q
      ? [h('b', null, t('Nothing matches the filter'))]
      : [h('b', null, t('No devices here yet')), t('Add one with its RustDesk ID, or add it from the RustDesk app.')]));
  };
  const empty = h('div', { class: 'empty' }), batch = h('div', { class: 'row batch' });
  for (const id of ab.sel) if (!data.peers.some(p => p.id === id)) ab.sel.delete(id);
  const batchBar = () => {
    const picked = data.peers.filter(p => ab.sel.has(p.id));
    batch.replaceChildren(...(picked.length ? [h('span', { class: 'muted' }, t('{0} selected', picked.length)),
      h('button', { class: 'btn small', onclick: () => batchTags(picked) }, t('Tags')),
      h('button', { class: 'btn small', onclick: () => batchCopy(picked) }, t('Copy to another address book')),
      h('button', { class: 'btn small danger', onclick: async () => { if (await confirmBox(t('Remove {0} entries from this address book?', picked.length), t('Remove'))) {
        await api('POST', `/address-books/${book.guid}/peers/delete`, { ids: picked.map(p => p.id) }); ab.sel.clear(); reload(); } } }, t('Remove')),
      h('button', { class: 'btn small', onclick: () => { ab.sel.clear(); paint(); } }, t('Clear'))] : []));
  };
  async function batchTags(picked) {
    if (!data.tags.length) { toast(t('This address book has no tags yet.')); return; }
    await dialog(t('Change tags of {0} entries', picked.length), [
      h('div', { class: 'tagpick' }, data.tags.map(tg => { const dot = h('i', { class: 'tagdot' }); dot.style.background = tagColor(tg); return h('label', null, h('input', { type: 'checkbox', name: 'tag', value: tg.name }), dot, tg.name); })),
      h('label', { class: 'check' }, h('input', { type: 'radio', name: 'op', value: 'add', checked: true }), t('Add tags')),
      h('label', { class: 'check' }, h('input', { type: 'radio', name: 'op', value: 'remove' }), t('Remove tags'))],
    async f => {
      const names = f.getAll('tag'), add = f.get('op') === 'add';
      for (const p of picked) {
        const cur = p.tags || [], next = add ? [...new Set([...cur, ...names])] : cur.filter(x => !names.includes(x));
        if (next.length !== cur.length) await api('PUT', `/address-books/${book.guid}/peers`, { id: p.id, tags: next });
      }
    }) && (ab.sel.clear(), reload());
  }
  async function batchCopy(picked) {
    const targets = books.filter(b => b.rule >= 2 && b.guid !== book.guid);
    let n = 0;
    await dialog(t('Copy to another address book'), [field(t('Address book'), h('select', { name: 'guid' }, targets.map(b => h('option', { value: b.guid }, bookName(b))))),
      h('p', { class: 'muted' }, t('Saved passwords are not copied. Tags the other book does not have are left out.'))],
    async f => {
      const target = await api('GET', '/address-books/' + f.get('guid')), known = new Set(target.tags.map(x => x.name));
      for (const p of picked) {
        const { hash, password, ...rest } = p;
        await api('PUT', `/address-books/${f.get('guid')}/peers`, { ...rest, tags: (p.tags || []).filter(x => known.has(x)) });
        n++;
      }
    }, { save: t('Copy') }) && (toast(t('{0} copied', n)), ab.sel.clear(), reload());
  }
  const exportBook = () => {
    const cols = ['id', 'alias', 'username', 'hostname', 'platform', 'tags', 'note'];
    const cell = v => '"' + String(Array.isArray(v) ? v.join(' ') : v ?? '').replace(/"/g, '""') + '"';
    const csv = [cols.join(','), ...data.peers.map(p => cols.map(c => cell(p[c])).join(','))].join('\r\n');
    const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })), download: bookName(book).replace(/[^\w.-]+/g, '_') + '.csv' });
    document.body.append(a); a.click(); a.remove();
  };
  // d is the book the entry belongs to: the open one, or another one a search found it in.
  const peerTile = (p, d) => {
    const s = splitId(p.id), tags = (p.tags || []).map(n => d.tags.find(x => x.name === n) || { name: n, color: 0 });
    const st = stateOf(p), edit = d.book.rule >= 2, host = [p.username, p.hostname].filter(Boolean).join('@');
    const art = h('div', { class: 'peer-art' }, platformIcon(p.platform),
      h('div', { class: 'host trunc' }, host || (s.server || '')),
      h('div', { class: 'tags' }, tags.slice(0, 6).map(tg => { const i = h('i', { title: tg.name }); i.style.background = tagColor(tg); return i; })));
    art.style.background = peerColor(s.id, p.platform);
    if (edit && d === data) art.prepend(h('input', { type: 'checkbox', class: 'pick-box', 'aria-label': t('Select'), checked: ab.sel.has(p.id), onchange: e => { e.target.checked ? ab.sel.add(p.id) : ab.sel.delete(p.id); batchBar(); } }));
    const more = h('button', { class: 'icon-btn', 'aria-label': t('More'), onclick: () => menu(more, [
      ...connectItems(p.id, p.platform),
      edit && '-', edit && { label: t('Edit'), run: () => editPeer(p, d) },
      edit && { label: t('Remove'), danger: true, run: async () => {
        if (await confirmBox(t('Remove {0} from this address book?', p.alias || fmtId(s.id)), t('Remove'))) { await api('POST', `/address-books/${d.book.guid}/peers/delete`, { ids: [p.id] }); reload(); }
      } }]) }, icon('more'));
    const chip = tg => { const dot = h('i', { class: 'tagdot' }); dot.style.background = tagColor(tg); return h('span', { class: 'chip' }, dot, tg.name); };
    return h('article', { class: 'peer', ondblclick: e => { if (!e.target.closest('button, input')) openInApp(p.id); } }, art, h('div', { class: 'peer-foot' },
      h('span', { class: 'dot ' + st, title: st === 'on' ? t('Online') : st === '' ? t('Offline') : '' }),
      h('div', { class: 'grow' }, h('div', { class: 'name trunc' }, p.alias || fmtId(s.id)), h('div', { class: 'sub trunc' }, p.alias ? fmtId(s.id) + (s.server ? ' @ ' + s.server : '') : (s.server || p.note || ''))),
      // Shown as columns in the list layout only.
      h('div', { class: 'cols' }, h('span', { class: 'trunc' }, host), h('span', { class: 'chips' }, tags.slice(0, 3).map(chip), tags.length > 3 && h('span', { class: 'chip' }, '+' + (tags.length - 3))), h('span', { class: 'trunc muted' }, p.note || '')),
      h('button', { class: 'icon-btn go', title: t('Connect'), 'aria-label': t('Connect'), onclick: () => openInApp(p.id) }, icon('go')),
      more));
  };
  const deviceTile = dv => peerTile({ id: dv.id, alias: dv.hostname, username: dv.username, hostname: dv.hostname, platform: platformOf(dv.os), note: dv.note },
    { book: { rule: 0, guid: '' }, tags: [], peers: [] });

  async function editPeer(p, d = data) {
    const s = splitId(p?.id), last = JSON.parse(localStorage.getItem('rdl-last-server') || '{}');
    const tagBoxes = d.tags.length ? field(t('Tags'), h('div', { class: 'tagpick' }, d.tags.map(tg => {
      const dot = h('i', { class: 'tagdot' }); dot.style.background = tagColor(tg);
      return h('label', null, h('input', { type: 'checkbox', name: 'tag', value: tg.name, checked: (p?.tags || []).includes(tg.name) }), dot, tg.name);
    }))) : null;
    await dialog(p ? t('Edit') : t('Add device'), [
      field(t('ID'), text('id', s.id, { required: true, inputmode: 'numeric', autofocus: !p })),
      field(t('Alias'), text('alias', p?.alias || '')),
      tagBoxes,
      field(t('Platform'), h('select', { name: 'platform' }, ['', 'Windows', 'Mac OS', 'Linux', 'Android'].map(v => h('option', { value: v, selected: (p?.platform || '') === v }, v || t('Unknown'))))),
      field(t('Note'), h('textarea', { name: 'note' }, p?.note || '')),
      h('details', { open: !!s.server }, h('summary', { class: 'muted' }, t('On another server')), h('div', null,
        h('p', { class: 'muted' }, t('Leave both empty for devices on this server.')),
        field(t('Server address'), text('server', p ? s.server : '', { placeholder: last.server || 'rustdesk.example.com' })),
        field(t('Server key'), text('key', p ? s.key : '', { placeholder: last.key || '' })))),
    ], async f => {
      const ns = { id: f.get('id').replace(/\s+/g, ''), server: f.get('server').trim(), key: f.get('key').trim() };
      if (ns.server) localStorage.setItem('rdl-last-server', JSON.stringify({ server: ns.server, key: ns.key }));
      const next = { ...(p || {}), id: joinId(ns), alias: f.get('alias').trim(), platform: f.get('platform'), note: f.get('note').trim(), tags: d.tags.length ? f.getAll('tag') : (p?.tags || []) };
      await api('PUT', `/address-books/${d.book.guid}/peers`, next);
      if (p && p.id !== next.id) await api('POST', `/address-books/${d.book.guid}/peers/delete`, { ids: [p.id] });
    }) && reload();
  }
  async function editTag(tg) {
    const cur = tg ? (tg.color || PALETTE[hash(tg.name) % PALETTE.length]) : PALETTE[6];
    const body = [field(t('Name'), text('name', tg?.name || '', { required: true, autofocus: true })),
      field(t('Color'), h('div', { class: 'swatches' }, PALETTE.map(c => { const i = h('i'); i.style.background = tagColor({ color: c });
        return h('label', null, h('input', { type: 'radio', name: 'color', value: c, checked: (c >>> 0) === (cur >>> 0) }), i); }))),
      tg && h('button', { class: 'btn danger small', type: 'button', onclick: async e => {
        await api('POST', `/address-books/${book.guid}/tags/delete`, { names: [tg.name] }); ab.tags.delete(tg.name); e.target.closest('dialog').querySelector('.actions .btn').click(); reload();
      } }, t('Delete tag'))];
    await dialog(tg ? t('Edit tag') : t('New tag'), body, async f => {
      const name = f.get('name').trim();
      await api('PUT', `/address-books/${book.guid}/tags`, { name: tg ? tg.name : name, rename: tg ? name : '', color: Number(f.get('color') || cur) });
      if (tg && ab.tags.delete(tg.name)) ab.tags.add(name);
    }) && reload();
  }
  async function shareBook() {
    const [{ users }, { groups }] = await Promise.all([api('GET', '/users'), api('GET', '/groups')]);
    const others = users.filter(u => u.id !== book.owner_id && !u.disabled);
    const rules = [[0, 'No access'], [1, 'Can view'], [2, 'Can edit'], [3, 'Full control']];
    const pick = (name, cur) => h('select', { name }, rules.map(([v, l]) => h('option', { value: v, selected: (cur || 0) === v }, t(l))));
    await dialog(t('Share {0}', book.name), others.length || groups.length ? [
      groups.map(g => field(t('Everyone in {0}', g.name), pick('g' + g.id, data.shares.find(x => x.group_id === g.id)?.rule))),
      others.map(u => field(u.username, pick('u' + u.id, data.shares.find(x => x.user_id === u.id)?.rule)))]
      : h('p', { class: 'muted' }, t('There is nobody else to share with yet.')),
    async f => api('PUT', `/address-books/${book.guid}/shares`, { shares: [
      ...groups.map(g => ({ group_id: g.id, rule: Number(f.get('g' + g.id)) })), ...others.map(u => ({ user_id: u.id, rule: Number(f.get('u' + u.id)) }))].filter(x => x.rule) })) && reload();
  }
  async function pinServer() {
    const bare = data.peers.filter(p => !splitId(p.id).server), c = state.overview?.client || {};
    await dialog(t('Pin a server on the entries'), [
      h('p', { class: 'muted' }, t('Entries that are a bare ID get the server address and key added, so the RustDesk app connects through that server even while you are signed in.')), h('br'),
      field(t('Server address'), text('server', (c.id_server || '').replace(/:21116$/, ''), { required: true })),
      field(t('Server key'), text('key', c.key || '')),
      !bare.length && h('p', { class: 'muted' }, t('All entries already carry a server.')),
    ], async f => {
      const server = f.get('server').trim(), key = f.get('key').trim();
      for (const p of bare) await api('PUT', `/address-books/${book.guid}/peers`, { ...p, id: joinId({ id: p.id, server, key }) });
      if (bare.length) await api('POST', `/address-books/${book.guid}/peers/delete`, { ids: bare.map(p => p.id) });
    }, { save: t('Pin on {0} entries', bare.length) }) && reload();
  }
  const newBook = async () => {
    let guid;
    const owners = state.user.is_admin ? (await api('GET', '/users')).users.filter(u => !u.disabled) : [];
    await dialog(t('New address book'), [field(t('Name'), text('name', '', { required: true, autofocus: true })), field(t('Note'), text('note')),
      owners.length > 1 && field(t('Owner'), h('select', { name: 'owner' }, owners.map(u => h('option', { value: u.id, selected: u.id === state.user.id }, u.username))))],
    async f => { guid = (await api('POST', '/address-books', { name: f.get('name'), note: f.get('note'), owner_id: Number(f.get('owner') || 0) })).guid; }) && go('books', guid);
  };
  const bookMenu = btn => menu(btn, [
    book.rule === 3 && !book.personal && { label: t('Rename'), run: async () => { await dialog(t('Rename'), [field(t('Name'), text('name', book.name, { required: true })), field(t('Note'), text('note', book.note)),
      field(t('Default password'), text('default_password', book.default_password), t('Offered by the app for entries of this book that have no password of their own. Stored as plain text.'))],
      f => api('PATCH', '/address-books/' + book.guid, { name: f.get('name'), note: f.get('note'), default_password: f.get('default_password') })) && reload(); } },
    book.rule === 3 && !book.personal && { label: t('Share'), run: shareBook },
    canEdit && { label: t('Pin a server on the entries'), run: pinServer },
    canEdit && { label: t('New tag'), run: () => editTag() },
    { label: t('Export'), run: exportBook },
    book.rule === 3 && !book.personal && '-',
    book.rule === 3 && !book.personal && { label: t('Delete'), danger: true, run: async () => {
      if (await confirmBox(t('Delete the address book {0} and its {1} entries?', book.name, data.peers.length), t('Delete'))) { await api('DELETE', '/address-books/' + book.guid); ab.guid = null; go('books'); render(); }
    } }]);

  const more = h('button', { class: 'icon-btn', 'aria-label': t('More'), onclick: () => bookMenu(more) }, icon('more'));
  const modeBtn = h('button', { class: 'icon-btn', title: ab.mode === 'list' ? t('Tiles') : t('List'), 'aria-label': ab.mode === 'list' ? t('Tiles') : t('List'), onclick: () => {
    ab.mode = ab.mode === 'list' ? 'tiles' : 'list'; localStorage.setItem('rdl-view', ab.mode); reload();
  } }, icon(ab.mode === 'list' ? 'tiles' : 'list'));
  const tagBtn = tg => {
    const dot = h('i', { class: 'tagdot' }); dot.style.background = tagColor(tg);
    const b = h('button', { class: 'pick' + (ab.tags.has(tg.name) ? ' on' : ''), 'aria-pressed': ab.tags.has(tg.name), onclick: () => {
      ab.tags.has(tg.name) ? ab.tags.delete(tg.name) : ab.tags.add(tg.name); b.classList.toggle('on'); paint();
    }, oncontextmenu: e => { if (canEdit) { e.preventDefault(); editTag(tg); } }, ondblclick: () => canEdit && editTag(tg) }, dot, h('span', { class: 'trunc' }, tg.name));
    return b;
  };

  // The list of books and tags folds away to give the entries the whole width.
  const narrow = localStorage.getItem('rdl-abside') === '1';
  const listsLabel = narrow ? t('Show address books and tags') : t('Hide address books and tags');
  const sideBtn = h('button', { class: 'icon-btn wide-only', title: listsLabel, 'aria-label': listsLabel, 'aria-expanded': String(!narrow), onclick: () => { localStorage.setItem('rdl-abside', narrow ? '0' : '1'); reload(); } }, icon('side'));
  const sortSel = h('select', { 'aria-label': t('Sort'), onchange: e => { ab.sort = e.target.value; localStorage.setItem('rdl-sort', ab.sort); paint(); } },
    [['added', 'As added'], ['name', 'Name'], ['id', 'ID'], ['status', 'Online first'], ['platform', 'Platform']].map(([v, l]) => h('option', { value: v, selected: ab.sort === v }, t(l))));
  main.replaceChildren(h('div', { class: 'ab' + (narrow ? ' narrow' : '') },
    h('div', { class: 'ab-side' },
      h('div', { class: 'group' }, h('h2', null, t('Address books'), h('button', { class: 'icon-btn', title: t('New address book'), 'aria-label': t('New address book'), onclick: newBook }, icon('plus'))),
        books.map(b => h('button', { class: 'pick' + (b.guid === book.guid ? ' on' : ''), onclick: () => go('books', b.guid) }, h('span', { class: 'trunc' }, bookName(b)), h('small', null, b.peer_count))),
        state.user.is_admin && h('label', { class: 'check muted', style: null }, h('input', { type: 'checkbox', checked: all, onchange: e => { localStorage.setItem('rdl-allbooks', e.target.checked ? '1' : '0'); reload(); } }), t('All address books'))),
      h('div', { class: 'group' }, h('h2', null, t('Tags'), canEdit && h('button', { class: 'icon-btn', title: t('New tag'), 'aria-label': t('New tag'), onclick: () => editTag() }, icon('plus'))),
        data.tags.map(tagBtn))),
    h('div', { class: 'ab-main' },
      h('div', { class: 'ab-select' }, h('select', { 'aria-label': t('Address book'), onchange: e => go('books', e.target.value) }, books.map(b => h('option', { value: b.guid, selected: b.guid === book.guid }, `${bookName(b)} (${b.peer_count})`))),
        h('button', { class: 'btn', onclick: newBook, 'aria-label': t('New address book') }, '+')),
      h('div', { class: 'toolbar' }, sideBtn, h('h1', { class: 'trunc' }, bookName(book)),
        book.owner_id !== state.user.id && h('span', { class: 'chip blue' }, t('Shared by {0}', book.owner)),
        !canEdit && h('span', { class: 'chip' }, t('Read only')),
        h('input', { class: 'search', type: 'search', placeholder: t('Search all address books'), 'aria-label': t('Search all address books'), value: ab.q, oninput: e => { ab.q = e.target.value; paint(); } }),
        modeBtn, canEdit && h('button', { class: 'btn primary', onclick: () => editPeer() }, t('Add device')), more),
      h('div', { class: 'filters' }, count, tagChips,
        seg(ab.status, [['all', t('All')], ['on', t('Online')], ['off', t('Offline')]], v => { ab.status = v; paint(); }), sortSel),
      batch, results, empty)));
  for (const el of main.querySelectorAll('.ab-side .check')) { el.style.margin = '8px'; el.style.fontSize = '12.5px'; }
  paint();
  if (ab.focus) { ab.focus = false; main.querySelector('.toolbar .search')?.focus(); }
  // Ask the ID servers again every half minute while this view is on screen.
  const again = () => { if (!document.body.contains(results)) return; asked.clear(); paint(); setTimeout(again, 30000); };
  setTimeout(again, 30000);
}

// ---------- devices ----------
const dev = { q: '', sel: new Set(), status: 'all', sort: localStorage.getItem('rdl-dev-sort') || 'status' };
async function devicesView(main) {
  const { devices } = await api('GET', '/devices');
  const admin = state.user.is_admin;
  for (const id of dev.sel) if (!devices.some(d => d.id === id)) dev.sel.delete(id);
  // Add devices to a book the caller may edit; the tag list follows the chosen book.
  const addToBook = async list => {
    const { address_books: books } = await api('GET', '/address-books' + (admin ? '?all=1' : ''));
    const mine = books.filter(b => b.rule >= 2), tagBox = h('div', { class: 'tagpick' });
    const name = b => (b.personal ? (b.owner_id === state.user.id ? t('My address book') : b.owner) : b.name) + (b.owner_id !== state.user.id ? ' (' + b.owner + ')' : '');
    const sel = h('select', { name: 'guid', onchange: () => loadTags() }, mine.map(b => h('option', { value: b.guid }, name(b))));
    let current = { peers: [], tags: [] };
    const loadTags = async () => {
      current = await api('GET', '/address-books/' + sel.value);
      tagBox.replaceChildren(...current.tags.map(tg => { const dot = h('i', { class: 'tagdot' }); dot.style.background = tagColor(tg); return h('label', null, h('input', { type: 'checkbox', name: 'tag', value: tg.name }), dot, tg.name); }));
    };
    await loadTags();
    let added = 0, skipped = 0;
    const one = list.length === 1 ? list[0] : null;
    await dialog(one ? t('Add to address book') : t('Add {0} devices to an address book', list.length), [field(t('Address book'), sel),
      one && field(t('Alias'), text('alias', one.hostname)), field(t('Tags'), tagBox), !one && h('p', { class: 'muted' }, t('Devices that are already in the book are skipped.'))],
    async f => {
      const have = new Set(current.peers.map(p => splitId(p.id).id));
      for (const d of list) {
        if (have.has(d.id)) { skipped++; continue; }
        await api('PUT', `/address-books/${f.get('guid')}/peers`, { id: d.id, alias: one ? f.get('alias').trim() : d.hostname, hostname: d.hostname, username: d.username, platform: platformOf(d.os), tags: f.getAll('tag') });
        added++;
      }
    }, { save: t('Add') }) && (toast(t('{0} added, {1} already there', added, skipped)), dev.sel.clear(), render());
  };
  const patch = (d, body) => api('PATCH', '/devices/' + encodeURIComponent(d.id), body);
  const row = d => {
    const more = h('button', { class: 'icon-btn', 'aria-label': t('More'), onclick: () => menu(more, [
      ...connectItems(d.id, d.os),
      '-',
      { label: t('Add to address book'), run: () => addToBook([d]) },
      admin && { label: t('Set owner'), run: async () => {
        const { users } = await api('GET', '/users');
        await dialog(t('Set owner'), [field(t('Owner'), h('select', { name: 'owner' }, h('option', { value: 0 }, t('Nobody')), users.map(u => h('option', { value: u.id, selected: u.id === d.user_id }, u.username))))],
          f => patch(d, { owner_id: Number(f.get('owner')) })) && render(); } },
      admin && { label: t('Set group'), run: async () => { await dialog(t('Set group'), [field(t('Group'), text('group', d.group), t('Devices with the same group name are listed together in the RustDesk app.'))],
        f => patch(d, { group: f.get('group') })) && render(); } },
      admin && { label: t('Note'), run: async () => { await dialog(t('Note'), [field(t('Note'), h('textarea', { name: 'note' }, d.note))], f => patch(d, { note: f.get('note') })) && render(); } },
      ...(admin ? d.conns.map(cid => ({ label: t('End session {0}', cid), danger: true, run: async () => {
        await api('POST', '/devices/' + encodeURIComponent(d.id) + '/disconnect', { conn_id: cid }); toast(t('The device closes the session within a few seconds.')); } })) : []),
      admin && '-',
      admin && { label: t('Forget'), danger: true, run: async () => { if (await confirmBox(t('Forget {0}? It comes back when it reports again.', d.hostname || fmtId(d.id)), t('Forget'))) { await api('DELETE', '/devices/' + encodeURIComponent(d.id)); render(); } } },
    ]) }, icon('more'));
    const art = h('div', { class: 'peer-art mini' }, platformIcon(d.os)); art.style.background = peerColor(d.id, platformOf(d.os));
    return h('div', { class: 'dev', ondblclick: e => { if (!e.target.closest('button, input')) openInApp(d.id); } }, h('input', { type: 'checkbox', 'aria-label': t('Select'), checked: dev.sel.has(d.id), onchange: e => { e.target.checked ? dev.sel.add(d.id) : dev.sel.delete(d.id); bar(); } }), art,
      h('div', { class: 'grow' }, h('div', { class: 'row' }, h('span', { class: 'dot ' + (d.online ? 'on' : '') }), h('b', { class: 'trunc' }, d.hostname || fmtId(d.id)), d.user && h('span', { class: 'chip blue' }, d.user),
        d.group && h('span', { class: 'chip' }, d.group), d.conns.length > 0 && h('span', { class: 'chip blue' }, t('{0} active', d.conns.length))),
      h('div', { class: 'sub trunc' }, [fmtId(d.id), d.username, d.os, d.version && 'v' + d.version].filter(Boolean).join(', ')),
      d.note && h('div', { class: 'sub trunc' }, d.note)),
      h('div', { class: 'sub wide-only' }, d.online ? t('Online') : t('Last seen {0}', ago(d.last_seen))),
      h('button', { class: 'icon-btn go', title: t('Connect'), 'aria-label': t('Connect'), onclick: () => openInApp(d.id) }, icon('go')), more);
  };
  const list = h('div', { class: 'panel list' }), tools = h('div', { class: 'row batch' });
  const bar = () => {
    const picked = devices.filter(d => dev.sel.has(d.id));
    tools.replaceChildren(...(picked.length ? [h('span', { class: 'muted' }, t('{0} selected', picked.length)),
      h('button', { class: 'btn small primary', onclick: () => addToBook(picked) }, t('Add to address book')),
      admin && h('button', { class: 'btn small danger', onclick: async () => { if (await confirmBox(t('Forget {0} devices? They come back when they report again.', picked.length), t('Forget'))) {
        for (const d of picked) await api('DELETE', '/devices/' + encodeURIComponent(d.id)); dev.sel.clear(); render(); } } }, t('Forget')),
      h('button', { class: 'btn small', onclick: () => { dev.sel.clear(); paint(); } }, t('Clear'))].filter(Boolean) : []));
  };
  const paint = () => {
    const q = dev.q.trim().toLowerCase();
    const name = d => (d.hostname || d.id).toLowerCase(), byName = (a, b) => name(a).localeCompare(name(b), lang, { numeric: true });
    const sorts = { status: (a, b) => (b.online - a.online) || byName(a, b), name: byName, seen: (a, b) => b.last_seen - a.last_seen };
    const shown = devices.filter(d => (dev.status === 'all' || d.online === (dev.status === 'on'))
      && (!q || [d.id, d.hostname, d.username, d.os, d.user, d.group, d.note, d.last_ip].some(v => String(v || '').toLowerCase().includes(q)))).sort(sorts[dev.sort] || sorts.status);
    list.replaceChildren(...(shown.length ? shown.map(row) : [h('div', { class: 'empty' }, h('span', null, devices.length ? h('b', null, t('Nothing matches the filter'))
      : [h('b', null, t('No device has reported to this server yet')), t('Devices appear here once RustDesk on them uses this server as API server.')]))]));
    bar();
  };
  const on = devices.filter(d => d.online).length;
  main.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', null, t('Devices')), h('span', { class: 'muted' }, `${devices.length} ${t('devices')}, ${on} ${t('online')}`),
    seg(dev.status, [['all', t('All')], ['on', t('Online')], ['off', t('Offline')]], v => { dev.status = v; paint(); }),
    h('select', { class: 'sort', 'aria-label': t('Sort'), onchange: e => { dev.sort = e.target.value; localStorage.setItem('rdl-dev-sort', dev.sort); paint(); } },
      [['status', 'Online first'], ['name', 'Name'], ['seen', 'Last seen']].map(([v, l]) => h('option', { value: v, selected: dev.sort === v }, t(l)))),
    h('input', { class: 'search', type: 'search', placeholder: t('Search devices'), 'aria-label': t('Search devices'), value: dev.q, oninput: e => { dev.q = e.target.value; paint(); } })), tools, list));
  paint();
}
const platformOf = os => { const s = (os || '').toLowerCase(); return s.includes('win') ? 'Windows' : s.includes('mac') ? 'Mac OS' : s.includes('android') ? 'Android' : s.includes('linux') || s.includes('ubuntu') || s.includes('debian') ? 'Linux' : ''; };

// ---------- users ----------
async function usersView(main) {
  const [{ users, mail }, { groups }, { address_books: allBooks }] = await Promise.all([api('GET', '/users'), api('GET', '/groups'), api('GET', '/address-books?all=1')]);
  const books = allBooks.filter(b => !b.personal);
  const pad = n => String(n).padStart(2, '0');
  const dayOf = ts => { if (!ts) return ''; const d = new Date(ts * 1000); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const endOf = day => day ? Math.floor(new Date(day + 'T23:59:59').getTime() / 1000) : 0;
  const validity = (adminAccount, none) => h('select', { name: 'invite_hours' }, [[24, '1 day'], [72, '3 days'], [168, '7 days']].map(([v, l]) => h('option', { value: v, selected: v === (adminAccount ? 24 : 72) }, t(l))), none && h('option', { value: 0 }, t('No link')));
  // showLink shows a fresh link once; it cannot be looked up again later.
  const showLink = (u, res) => dialog(t('Link for {0}', u.username), [
    h('div', { class: 'copybox' }, h('span', { class: 'mono grow wrap' }, res.url), h('button', { class: 'btn small', type: 'button', onclick: () => copy(res.url) }, t('Copy'))), h('br'),
    h('p', { class: 'muted' }, t('Works once, until {0}. Pass it on over a channel you trust: whoever opens it first gets the account.', when(res.expires_at))),
    res.emailed && h('p', null, t('Sent to {0}.', u.email)),
    res.email_error && h('p', { class: 'err' }, t('Could not send the e-mail: {0}', res.email_error))], async () => {}, { save: t('Done') });
  const invite = async u => {
    let res;
    const ok = await dialog(t('Invite or reset link'), [
      h('p', { class: 'muted' }, t('With this link the person chooses their own password, or links their sign-in provider. It works once.')), h('br'),
      field(t('Valid for'), validity(u.is_admin), u.is_admin && t('For an administrator the link is valid for one day at most.')),
      mail && u.email && h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'email' }), t('Send the link by e-mail'))],
    async f => { res = await api('POST', `/users/${u.id}/invite`, { hours: Number(f.get('invite_hours')), email: f.has('email'), lang }); }, { save: t('Make the link') });
    if (ok) { await showLink(u, res); render(); }
  };
  const editGroup = async g => { await dialog(g ? t('Edit group') : t('New group'), [field(t('Name'), text('name', g?.name || '', { required: true, autofocus: !g })),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'shared', checked: g?.shared }), t('Members see each other\'s devices in the RustDesk app')),
    h('p', { class: 'muted hint' }, t('In a regular group everybody sees only their own devices.'))],
  f => api('PUT', '/groups/' + (g ? g.id : 'new'), { name: f.get('name'), shared: f.has('shared') })) && render(); };
  const edit = async u => {
    let made;
    const saved = await dialog(u ? t('Edit user') : t('New user'), [
      !u && field(t('Username'), text('username', '', { required: true, autofocus: true })),
      field(t('E-mail'), h('input', { type: 'email', name: 'email', value: u?.email || '' })),
      field(t('Display name'), text('display_name', u?.display_name || '')),
      !u && field(t('Password'), h('input', { type: 'password', name: 'password', autocomplete: 'new-password', minlength: 8 }), t('Leave empty and let the person choose it through the invite link.')),
      !u && field(t('Invite link'), validity(false, true)),
      !u && mail && h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'invite_email' }), t('Send the link by e-mail')),
      groups.length > 0 && field(t('Group'), h('select', { name: 'group_id' }, h('option', { value: 0 }, t('No group')), groups.map(g => h('option', { value: g.id, selected: g.id === u?.group_id }, g.name)))),
      !u && books.length > 0 && field(t('Address books'), h('div', null, books.map(b => h('div', { class: 'row', style: 'margin-bottom:6px' }, h('span', { class: 'grow trunc' }, b.name),
        h('select', { name: 'share:' + b.guid, style: 'width:auto' }, h('option', { value: 0 }, t('No access')), h('option', { value: 1 }, t('View')), h('option', { value: 2 }, t('Edit'))))))),
      field(t('Account ends on'), h('input', { type: 'date', name: 'expires', value: dayOf(u?.expires_at) }), t('Empty for an account without an end. From that day on the account cannot sign in. Not for administrators.')),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'is_admin', checked: u?.is_admin }), t('Administrator')),
      u && h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'disabled', checked: u.disabled }), t('Disabled')),
      u?.has_totp && h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'reset_totp' }), t('Reset two-step sign-in')),
    ], async f => {
      const body = { email: f.get('email'), display_name: f.get('display_name'), is_admin: f.has('is_admin'), expires_at: endOf(f.get('expires')), ...(f.has('group_id') ? { group_id: Number(f.get('group_id')) } : {}) };
      if (u) return api('PATCH', '/users/' + u.id, { ...body, disabled: f.has('disabled'), reset_totp: f.has('reset_totp') });
      const shares = books.map(b => ({ guid: b.guid, rule: Number(f.get('share:' + b.guid)) })).filter(x => x.rule > 0);
      const hours = Number(f.get('invite_hours'));
      made = await api('POST', '/users', { ...body, username: f.get('username'), password: f.get('password'), shares, invite: hours > 0, invite_hours: hours, invite_email: f.has('invite_email'), lang });
    });
    if (saved && made?.invite) await showLink(made.user, made.invite);
    if (saved) render();
  };
  const setPw = u => dialog(t('Set password'), [field(t('New password'), h('input', { type: 'password', name: 'password', autocomplete: 'new-password', minlength: 8, required: true }), t('At least 8 characters.'))],
    f => api('POST', `/users/${u.id}/password`, { password: f.get('password') })).then(ok => ok && toast(t('Password changed')));
  const row = u => {
    const more = h('button', { class: 'icon-btn', 'aria-label': t('More'), onclick: () => menu(more, [
      { label: t('Edit'), run: () => edit(u) }, { label: t('Invite or reset link'), run: () => invite(u) }, { label: t('Set password'), run: () => setPw(u) },
      u.invite_expires_at > 0 && { label: t('Withdraw the link'), run: async () => { try { await api('DELETE', `/users/${u.id}/invite`); toast(t('Link withdrawn')); } catch (ex) { toast(ex.message); } render(); } },
      u.id !== state.user.id && '-', u.id !== state.user.id && { label: t('Delete'), danger: true, run: async () => {
        if (await confirmBox(t('Delete the user {0}? Their address books are deleted too.', u.username), t('Delete'))) { try { await api('DELETE', '/users/' + u.id); } catch (ex) { toast(ex.message); } render(); }
      } }]) }, icon('more'));
    return h('div', null, h('div', { class: 'avatar' }, u.username[0].toUpperCase()),
      h('div', { class: 'grow' }, h('div', { class: 'row' }, h('b', { class: 'trunc' }, u.username), u.is_admin && h('span', { class: 'chip blue' }, t('Administrator')), u.disabled && h('span', { class: 'chip' }, t('Disabled')),
        u.expired ? h('span', { class: 'chip' }, t('Ended')) : u.expires_at > 0 && h('span', { class: 'chip' }, t('Until {0}', dayOf(u.expires_at))),
        u.invite_expires_at > 0 && h('span', { class: 'chip blue' }, t('Invited')),
        u.group_id > 0 && h('span', { class: 'chip' }, groups.find(g => g.id === u.group_id)?.name)),
        h('div', { class: 'sub trunc' }, [u.display_name, u.email].filter(Boolean).join(', '))),
      h('div', { class: 'row wide-only' }, u.providers.map(p => h('span', { class: 'chip' }, p)), u.has_totp && h('span', { class: 'chip blue' }, t('Two-step')), !u.has_password && h('span', { class: 'chip' }, t('No password'))), more);
  };
  main.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', null, t('Users')), h('button', { class: 'btn primary', onclick: () => edit() }, t('New user'))),
    h('div', { class: 'panel list' }, users.map(row)),
    h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Groups')), h('button', { class: 'btn small', onclick: () => editGroup() }, t('New group'))),
      h('div', { class: 'list' }, groups.length ? groups.map(g => h('div', null, h('div', { class: 'grow' }, h('div', { class: 'row' }, h('b', null, g.name), g.shared && h('span', { class: 'chip blue' }, t('Shared group'))), h('div', { class: 'sub' }, t('{0} members', g.members))),
        h('button', { class: 'btn small', onclick: () => editGroup(g) }, t('Edit')),
        h('button', { class: 'btn small danger', onclick: async () => { if (await confirmBox(t('Delete the group {0}? Its members stay, without a group.', g.name), t('Delete'))) { await api('DELETE', '/groups/' + g.id); render(); } } }, t('Delete'))))
        : h('div', { class: 'muted' }, t('No groups yet'))))));
}

// ---------- sessions ----------
async function sessionsView(main) {
  const all = state.user.is_admin && localStorage.getItem('rdl-allsessions') === '1';
  const { sessions } = await api('GET', '/sessions' + (all ? '?all=1' : ''));
  const row = s => h('div', null, h('div', { class: 'grow' },
    h('div', { class: 'row' }, h('b', { class: 'trunc' }, s.kind === 'api' ? s.name : s.kind === 'console' ? t('Web console') : (s.device_name || t('RustDesk app'))), all && h('span', { class: 'chip blue' }, s.username)),
    h('div', { class: 'sub trunc' }, [s.kind === 'client' ? fmtId(s.device_id) : '', s.kind === 'client' ? s.device_os : '', s.ip, t('Last used {0}', ago(s.last_used_at))].filter(Boolean).join(', '))),
  h('button', { class: 'btn small', onclick: async () => { await api('DELETE', '/sessions/' + s.id); render(); } }, s.kind === 'api' ? t('Revoke') : t('Sign out')));
  const newToken = async () => {
    let token;
    if (!await dialog(t('New API token'), [h('p', { class: 'muted' }, t('For scripts and for rustdesk --assign. The token is shown once.')), h('br'), field(t('Name'), text('name', '', { required: true, autofocus: true }))],
      async f => { token = (await api('POST', '/tokens', { name: f.get('name') })).token; })) return;
    await dialog(t('New API token'), [h('p', { class: 'muted' }, t('Copy the token now. It cannot be shown again.')), h('br'),
      h('div', { class: 'copybox' }, h('span', { class: 'mono grow', style: null }, token), h('button', { class: 'btn small', type: 'button', onclick: () => copy(token) }, t('Copy')))], async () => {}, { save: t('Done') });
    render();
  };
  const apps = sessions.filter(s => s.kind !== 'api'), tokens = sessions.filter(s => s.kind === 'api');
  main.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', null, t('Signed-in apps and browsers')),
    state.user.is_admin && h('select', { 'aria-label': t('Sessions'), onchange: e => { localStorage.setItem('rdl-allsessions', e.target.value); render(); } },
      h('option', { value: '0', selected: !all }, t('Mine')), h('option', { value: '1', selected: all }, t('Everyone')))),
  h('div', { class: 'panel list' }, apps.map(row)),
  h('section', { class: 'panel' }, h('header', null, h('h2', null, t('API tokens')), h('button', { class: 'btn small', onclick: newToken }, t('New API token'))),
    h('div', { class: 'list' }, tokens.length ? tokens.map(row) : h('div', { class: 'muted' }, t('No API token yet'))))));
  for (const el of main.querySelectorAll('.head select')) el.style.width = 'auto';
  for (const el of main.querySelectorAll('.copybox .mono')) el.style.wordBreak = 'break-all';
}

// ---------- updates ----------
// The server asks GitHub only when "Check for updates" is pressed. "Update now" leaves a
// request for the updater, a root service installed with the server, which installs the
// release and restarts the server; the page waits for the new version and reloads.
function updatePanel() {
  const body = h('div', { class: 'pad' }, h('p', { class: 'muted' }, t('Loading…')));
  const sec = h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Updates'))), body);
  const NOT_HERE = {
    not_set_up: 'Updates from the console are not set up on this server. Run the install script again to set them up; it updates the server as well.',
    docker: 'This server runs in a container. To update it, pull the new image and create the container again.',
    not_release: 'This build is not a release, so it is not updated from here. Install a release with the install script.',
  };
  const last = st => {
    if (!st) return null;
    if (st.state === 'done') return h('p', { class: 'muted' }, t('Last update: from {0} to {1}, {2}.', st.from, st.to, when(st.at)));
    if (st.state === 'running') return h('p', { class: 'muted' }, t('Updating to {0}…', st.to));
    return h('p', { class: 'err' }, t('The last update failed ({0}): {1}', when(st.at), st.message || ''));
  };
  const show = (u, found) => {
    const out = [h('p', null, t('This server runs {0}.', u.version))];
    if (!u.enabled) out.push(h('p', { class: 'muted' }, t(NOT_HERE[u.reason] || NOT_HERE.not_set_up)));
    out.push(last(u.status));
    if (u.pending) out.push(h('p', { class: 'muted' }, t('An update is starting…')));
    const rel = found || u.latest;
    if (rel && u.newer) {
      out.push(h('p', null, h('b', null, t('{0} is available.', rel.tag)), ' ', h('a', { href: rel.url, target: '_blank', rel: 'noopener' }, t('What changed'))));
    } else if (rel) {
      out.push(h('p', { class: 'muted' }, t('This is the newest release.')));
    }
    const check = h('button', { class: 'btn', type: 'button', onclick: async () => {
      check.disabled = true;
      try { const r = await api('POST', '/update/check'); show({ ...u, ...r }, r.latest); } catch (ex) { toast(ex.message); check.disabled = false; }
    } }, t('Check for updates'));
    const go = rel && u.newer && u.enabled && !u.pending && h('button', { class: 'btn primary', type: 'button', onclick: async () => {
      if (!await confirmBox(t('Update to {0} now? The server restarts, and the console is back after a minute or so.', rel.tag), t('Update now'))) return;
      try { await api('POST', '/update', { version: rel.tag }); } catch (ex) { toast(ex.message); return; }
      waitFor(rel.tag);
    } }, t('Update now'));
    out.push(h('div', { class: 'row' }, go, check));
    body.replaceChildren(...out.filter(Boolean));
  };
  // Waits for the server to answer with the new version, for at most three minutes.
  const waitFor = tag => {
    const msg = h('p', null, t('Updating to {0}. This page reloads when the server is back.', tag));
    body.replaceChildren(msg);
    const until = Date.now() + 180000;
    const poll = async () => {
      try {
        const v = await (await fetch('/healthz', { cache: 'no-store' })).json();
        if (v.version === tag) { location.reload(); return; }
        const u = await api('GET', '/update');
        if (u.status && u.status.state === 'failed' && u.status.to === tag && !u.pending) { show(u); return; }
      } catch { /* restarting */ }
      if (Date.now() < until) setTimeout(poll, 2000);
      else msg.replaceWith(h('p', { class: 'err' }, t('The server did not come back with {0} in three minutes. The updater writes to its log: journalctl -u rustdesk-api-lite-update', tag)));
    };
    setTimeout(poll, 2000);
  };
  api('GET', '/update').then(u => show(u), ex => body.replaceChildren(h('p', { class: 'err' }, ex.message)));
  return sec;
}

// ---------- logs ----------
const logs = { tab: 'connections', offset: 0 };
const CHANGES = { 'user.create': 'Account created', 'user.update': 'Account changed', 'user.delete': 'Account deleted', 'user.password': 'Password set', 'user.invite': 'Invite link made',
  'user.invite.withdraw': 'Invite link withdrawn', 'user.invite.used': 'Invite link used', 'user.totp': 'Two-step sign-in changed', 'user.provider': 'Sign-in provider linked or unlinked',
  'group.save': 'Group saved', 'group.delete': 'Group deleted', 'book.create': 'Address book created', 'book.update': 'Address book changed', 'book.delete': 'Address book deleted',
  'book.shares': 'Sharing changed', 'device.update': 'Device changed', 'device.forget': 'Device forgotten', 'device.disconnect': 'Session on a device ended', 'session.end': 'Sign-in ended',
  'token.create': 'API token created', 'settings.update': 'Settings changed', 'provider.save': 'Sign-in provider saved', 'provider.delete': 'Sign-in provider deleted',
  'server.command': 'Server command run', 'server.update': 'Update started', 'mail.test': 'Test e-mail sent' };
const ALARMS = { 0: 'Blocked by the address whitelist', 1: 'More than 30 failed attempts', 2: 'Six failed attempts within a minute', 6: 'Repeated attempts from one IPv6 range',
  7: 'Terminal sign-in attempts throttled', 8: 'Too many terminal sign-ins at once', 9: 'Session went beyond its permission', 10: 'Blocked by the ID whitelist' };
async function logsView(main) {
  const size = 50, admin = state.user.is_admin;
  if (!admin) logs.tab = 'logins';
  const { rows, total } = await api('GET', `/logs/${logs.tab}?limit=${size}&offset=${logs.offset}`);
  const tab = (id, label) => h('button', { class: 'btn small' + (logs.tab === id ? ' primary' : ''), onclick: () => { logs.tab = id; logs.offset = 0; render(); } }, t(label));
  const two = (a, b) => h('td', null, h('div', null, a), b && h('div', { class: 'sub muted' }, b));
  const info = raw => { try { const o = JSON.parse(raw); return [o.name, o.id && fmtId(o.id), o.ip].filter(Boolean).join(', '); } catch { return raw; } };
  const defs = {
    connections: { empty: 'No connections recorded yet', cols: ['Device', 'From', 'IP', 'Started', 'Duration', 'Note'], row: r => [
      two(r.device || fmtId(r.device_id), r.device && fmtId(r.device_id)), two(r.peer_name || fmtId(r.peer_id) || '?', r.peer_name && fmtId(r.peer_id)), h('td', { class: 'mono' }, r.ip), h('td', null, when(r.started_at)),
      h('td', null, r.ended_at ? span(r.ended_at - r.started_at) : h('span', { class: 'muted' }, Date.now() / 1000 - r.started_at < 86400 ? t('ongoing') : '')), h('td', null, r.note)] },
    files: { empty: 'No file transfers recorded yet', cols: ['Device', 'From', 'Path', 'Time'], row: r => [h('td', null, fmtId(r.device_id)), h('td', null, fmtId(r.peer_id)), h('td', { class: 'mono' }, r.path), h('td', null, when(r.at))] },
    logins: { empty: 'No sign-ins recorded yet', cols: ['User', 'Result', 'Method', 'Device', 'IP', 'Time'], row: r => [h('td', null, r.username), h('td', null, h('span', { class: 'chip' + (r.ok ? ' blue' : '') }, r.ok ? t('Signed in') : t('Refused'))),
      h('td', null, r.method), two(r.kind === 'console' ? t('Web console') : (r.device_name || t('RustDesk app')), r.device_id && fmtId(r.device_id)), h('td', { class: 'mono' }, r.ip), h('td', null, when(r.at))] },
    alarms: { empty: 'No alarms. Devices report blocked addresses and repeated failed attempts here.', cols: ['Device', 'Event', 'Details', 'Time'], row: r => [two(r.device || fmtId(r.device_id), r.device && fmtId(r.device_id)),
      h('td', null, ALARMS[r.type] ? t(ALARMS[r.type]) : t('Security event {0}', r.type)), h('td', null, info(r.info)), h('td', null, when(r.at))] },
    changes: { empty: 'No changes recorded yet', cols: ['Time', 'Who', 'What', 'Target', 'Details'], row: r => [h('td', null, when(r.at)), two(r.actor, r.ip), h('td', null, CHANGES[r.action] ? t(CHANGES[r.action]) : r.action),
      h('td', null, r.target), h('td', null, r.detail)] },
  };
  const d = defs[logs.tab];
  main.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', null, t('Logs')),
    admin && [tab('connections', 'Connections'), tab('files', 'File transfers'), tab('logins', 'Sign-ins'), tab('alarms', 'Alarms'), tab('changes', 'Changes')]),
  h('div', { class: 'panel' }, rows.length ? h('div', { class: 'scroll-x' }, h('table', null, h('thead', null, h('tr', null, d.cols.map(x => h('th', null, t(x))))), h('tbody', null, rows.map(r => h('tr', null, d.row(r))))))
    : h('div', { class: 'empty' }, h('b', null, t(d.empty)))),
  total > size && h('div', { class: 'row pager' }, h('button', { class: 'btn small', disabled: logs.offset === 0, onclick: () => { logs.offset = Math.max(0, logs.offset - size); render(); } }, t('Newer')),
    h('span', { class: 'muted' }, `${logs.offset + 1}–${Math.min(total, logs.offset + size)} / ${total}`),
    h('button', { class: 'btn small', disabled: logs.offset + size >= total, onclick: () => { logs.offset += size; render(); } }, t('Older')))));
}

// ---------- settings ----------
async function settingsView(main) {
  const admin = state.user.is_admin;
  const [ov, cfg, grp] = await Promise.all([api('GET', '/overview'), admin ? api('GET', '/settings') : null, admin ? api('GET', '/groups') : null]);
  state.overview = ov;
  const c = ov.counts, panels = [];
  panels.push(h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Overview')), h('span', { class: 'muted' }, t('Version {0}', ov.version))),
    h('div', { class: 'pad stats' }, [[c.devices, 'devices'], [c.devices_online, 'online'], [c.users, 'users'], [c.peers, 'address book entries']].map(([n, l]) => h('div', null, h('b', null, n), h('span', null, t(l)))))));
  if (ov.client.encoded) panels.push(h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Client configuration'))),
    h('div', { class: 'pad' }, h('p', { class: 'muted' }, t('Paste this into RustDesk under Settings, Network, ID/Relay server, Import.')), h('br'),
      h('div', { class: 'copybox' }, h('span', { class: 'mono trunc grow' }, ov.client.encoded), h('button', { class: 'btn small', onclick: () => copy(ov.client.encoded) }, t('Copy'))))));
  if (admin) {
    const form = h('form', { class: 'pad', onsubmit: async e => {
      e.preventDefault();
      const f = new FormData(form);
      try { await api('PUT', '/settings', Object.fromEntries(['id_server', 'relay_server', 'server_key', 'public_url'].map(k => [k, f.get(k)]))); toast(t('Saved')); render(); } catch (ex) { toast(ex.message); }
    } },
      field(t('ID server'), text('id_server', cfg.id_server, { placeholder: 'rustdesk.example.com' })),
      field(t('Relay server'), text('relay_server', cfg.relay_server, { placeholder: 'rustdesk.example.com' })),
      field(t('Public key'), text('server_key', cfg.server_key)),
      field(t('Public address of this console'), h('input', { type: 'url', name: 'public_url', value: cfg.public_url, placeholder: location.origin }), t('Shown to users and used to build the client configuration.')),
      h('button', { class: 'btn primary', type: 'submit' }, t('Save')));
    panels.push(h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Server'))), form));
    const devForm = h('form', { class: 'pad', onsubmit: async e => {
      e.preventDefault();
      const f = new FormData(devForm), strategy = {};
      for (const line of f.get('strategy').split('\n')) { const i = line.indexOf('='); if (i > 0) strategy[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
      try { await api('PUT', '/settings', { allow_presets: f.has('allow_presets'), online_lookup: f.has('online_lookup'), log_days: f.get('log_days'), idle_days: f.get('idle_days'), strategy }); toast(t('Saved')); } catch (ex) { toast(ex.message); }
    } },
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'online_lookup', checked: cfg.online_lookup }), t('Ask ID servers which devices are online')),
      h('p', { class: 'muted hint' }, t('For the dots in the address books this server asks the ID server of each entry, also the servers of other fleets. Off, only devices that report to this server show a state.')),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'allow_presets', checked: cfg.allow_presets }), t('Let installations enrol themselves')),
      h('p', { class: 'muted hint' }, t('A custom RustDesk client can name its owner, group and address book (preset options). Leave off unless you deploy such clients.')),
      field(t('Keep logs for (days)'), text('log_days', cfg.log_days, { inputmode: 'numeric' }), t('Empty keeps them forever.')),
      field(t('Sign out apps not used for (days)'), text('idle_days', cfg.idle_days, { inputmode: 'numeric' }), t('Empty never signs them out.')),
      field(t('Options sent to every device'), h('textarea', { name: 'strategy', class: 'mono', rows: 4, placeholder: 'enable-lan-discovery=N' }, Object.entries(cfg.strategy).map(([k, v]) => k + '=' + v).join('\n')),
        t('One option per line as name=value. An empty value removes the option on the devices.')),
      h('button', { class: 'btn primary', type: 'submit' }, t('Save')));
    panels.push(h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Devices and logs'))), devForm));
    const outBox = h('pre', { class: 'mono cmd-out hide' });
    const cmd = h('form', { class: 'pad', onsubmit: async e => {
      e.preventDefault();
      const f = new FormData(cmd);
      outBox.classList.remove('hide');
      try { outBox.textContent = (await api('POST', '/server-cmd', { target: f.get('target'), cmd: f.get('cmd') })).output || '(no output)'; } catch (ex) { outBox.textContent = ex.message; }
    } }, h('p', { class: 'muted' }, t('Type h to list the commands the server accepts. Works when hbbs and hbbr run on this machine.')), h('br'),
      h('div', { class: 'row cmd-row' }, h('select', { name: 'target', 'aria-label': t('Server') }, h('option', { value: 'hbbs' }, t('ID server (hbbs)')), h('option', { value: 'hbbr' }, t('Relay server (hbbr)'))),
        h('input', { type: 'text', name: 'cmd', class: 'mono grow', placeholder: 'h', 'aria-label': t('Command'), required: true, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }),
        h('button', { class: 'btn', type: 'submit' }, t('Run'))), outBox);
    panels.push(h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Server commands'))), cmd));
    panels.push(updatePanel());
    const m = cfg.mail;
    const mailForm = h('form', { class: 'pad', onsubmit: async e => {
      e.preventDefault();
      const f = new FormData(mailForm);
      try { await api('PUT', '/settings', { mail: { host: f.get('host'), port: f.get('port'), security: f.get('security'), user: f.get('user'), password: f.get('password'), from: f.get('from') } }); toast(t('Saved')); render(); } catch (ex) { toast(ex.message); }
    } },
      h('p', { class: 'muted' }, t('Optional. With it, invite links can be mailed; without it you pass them on yourself. The password is stored as plain text on this server. Leave the mail server empty to switch it off.')), h('br'),
      field(t('Mail server'), text('host', m.host, { placeholder: 'smtp.example.com' })),
      field(t('Connection'), h('select', { name: 'security' }, [['starttls', 'STARTTLS (usual, port 587)'], ['tls', 'TLS from the start (port 465)'], ['none', 'Not encrypted (a mail server on this machine)']].map(([v, l]) => h('option', { value: v, selected: m.security === v }, t(l))))),
      field(t('Port'), text('port', m.port, { inputmode: 'numeric', placeholder: '587' })),
      field(t('User name'), text('user', m.user)),
      field(t('Password'), h('input', { type: 'password', name: 'password', autocomplete: 'off' }), m.password_set && t('Leave empty to keep the stored password.')),
      field(t('Sender address'), text('from', m.from, { placeholder: 'RustDesk <rustdesk@example.com>' })),
      h('button', { class: 'btn primary', type: 'submit' }, t('Save')));
    const testForm = h('form', { class: 'pad row', onsubmit: async e => {
      e.preventDefault();
      try { await api('POST', '/mail/test', { to: new FormData(testForm).get('to') }); toast(t('Test message sent')); } catch (ex) { toast(ex.message); }
    } }, h('input', { type: 'email', name: 'to', class: 'grow', required: true, value: state.user.email || '', placeholder: t('Address for the test'), 'aria-label': t('Address for the test') }),
      h('button', { class: 'btn', type: 'submit' }, t('Send a test message')));
    panels.push(h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Outgoing e-mail')), h('span', { class: 'chip' + (m.ready ? ' blue' : '') }, m.ready ? t('On') : t('Off'))), mailForm, m.ready && testForm));
    const editProvider = async p => {
      await dialog(p ? p.name : t('Add provider'), [
        !p && field(t('Name'), text('name', 'google', { required: true, pattern: '[a-z0-9_-]+' })),
        field(t('Issuer'), h('input', { type: 'url', name: 'issuer', value: p?.issuer || 'https://accounts.google.com', required: true }), t('For GitHub use the issuer https://github.com.')),
        field(t('Client ID'), text('client_id', p?.client_id || '', { required: true })),
        field(t('Client secret'), h('input', { type: 'password', name: 'client_secret', autocomplete: 'off', required: !p }), p && t('Leave empty to keep the stored secret.')),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'auto_register', checked: p?.auto_register }), t('Create accounts for new people who sign in')),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'link_by_email', checked: p?.link_by_email }), t('Sign people in to the account that has their verified e-mail address')),
        h('small', { class: 'muted', style: 'display:block;margin:4px 0 14px' }, t('Only for a provider you trust to verify addresses, such as your own directory. Administrators are never found this way: they link the sign-in themselves, under Settings.')),
        field(t('Only for e-mail addresses at these domains'), text('allowed_domains', p?.allowed_domains || '', { placeholder: 'example.com' }),
          t('Limits the two options above, for example example.com. Empty: every address the provider verified. A sign-in that someone linked themselves, or through an invite link, always works.')),
        grp.groups.length > 0 && field(t('Group for the accounts it creates'), h('select', { name: 'default_group_id' }, h('option', { value: 0 }, t('No group')), grp.groups.map(g => h('option', { value: g.id, selected: g.id === p?.default_group_id }, g.name)))),
        field(t('Redirect address to register at the provider'), h('div', { class: 'copybox' }, h('span', { class: 'mono trunc grow' }, cfg.oidc_callback), h('button', { class: 'btn small', type: 'button', onclick: () => copy(cfg.oidc_callback) }, t('Copy')))),
      ], f => api('PUT', '/oidc/' + encodeURIComponent(p ? p.name : f.get('name')), { issuer: f.get('issuer'), client_id: f.get('client_id'), client_secret: f.get('client_secret'), auto_register: f.has('auto_register'), link_by_email: f.has('link_by_email'), allowed_domains: f.get('allowed_domains'), default_group_id: Number(f.get('default_group_id') || 0) })) && render();
    };
    panels.push(h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Sign-in providers')), h('button', { class: 'btn small', onclick: () => editProvider() }, t('Add provider'))),
      h('div', { class: 'list' }, cfg.oidc.length ? cfg.oidc.map(p => h('div', null, h('div', { class: 'grow' }, h('b', null, p.name), h('div', { class: 'sub trunc' }, p.issuer)),
        h('button', { class: 'btn small', onclick: () => editProvider(p) }, t('Edit')),
        h('button', { class: 'btn small danger', onclick: async () => { if (await confirmBox(t('Delete the provider {0}? People linked through it lose that sign-in.', p.name), t('Delete'))) { await api('DELETE', '/oidc/' + encodeURIComponent(p.name)); render(); } } }, t('Delete'))))
        : h('div', { class: 'muted' }, t('No provider configured')))));
  }
  const pw = h('form', { class: 'pad', onsubmit: async e => {
    e.preventDefault();
    const f = new FormData(pw);
    try { await api('POST', '/me/password', { current: f.get('current') || '', new: f.get('new') }); pw.reset(); toast(t('Password changed')); } catch (ex) { toast(ex.message); }
  } },
    state.user.has_password && field(t('Current password'), h('input', { type: 'password', name: 'current', autocomplete: 'current-password', required: true })),
    field(t('New password'), h('input', { type: 'password', name: 'new', autocomplete: 'new-password', minlength: 8, required: true }), t('At least 8 characters.')),
    h('button', { class: 'btn', type: 'submit' }, t('Change password')));
  panels.push(h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Your password'))), pw));
  const twoStep = async () => {
    if (state.user.has_totp) {
      await dialog(t('Two-step sign-in'), [field(t('Code from your authenticator app'), text('code', '', { inputmode: 'numeric', required: true, autofocus: true }))],
        f => api('POST', '/me/totp/off', { code: f.get('code') }), { save: t('Turn off'), danger: true }) && (state.user.has_totp = false, toast(t('Two-step sign-in is off')), render());
      return;
    }
    const { secret, uri } = await api('POST', '/me/totp/new', {});
    await dialog(t('Two-step sign-in'), [h('p', { class: 'muted' }, t('Add this key to an authenticator app, then enter the code it shows.')), h('br'),
      h('div', { class: 'copybox' }, h('span', { class: 'mono grow wrap' }, secret.replace(/(.{4})/g, '$1 ').trim()), h('button', { class: 'btn small', type: 'button', onclick: () => copy(secret) }, t('Copy'))),
      h('p', null, h('a', { href: uri }, t('Open in authenticator app'))), h('br'),
      field(t('Code'), text('code', '', { inputmode: 'numeric', required: true, autocomplete: 'one-time-code' }))],
    f => api('POST', '/me/totp', { secret, code: f.get('code') }), { save: t('Turn on') }) && (state.user.has_totp = true, toast(t('Two-step sign-in is on')), render());
  };
  if (state.user.has_password) panels.push(h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Two-step sign-in')), h('span', { class: 'chip' + (state.user.has_totp ? ' blue' : '') }, state.user.has_totp ? t('On') : t('Off')),
    h('button', { class: 'btn small', onclick: twoStep }, state.user.has_totp ? t('Turn off') : t('Turn on'))),
  h('div', { class: 'pad muted' }, t('Besides your password, signing in will ask for a code from your phone. Sign-in through a provider is not affected.'))));
  if (state.providers.length) panels.push(h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Ways to sign in'))),
    h('div', { class: 'list' }, state.providers.map(p => { const linked = (state.user.providers || []).includes(p);
      return h('div', null, h('div', { class: 'grow' }, h('b', null, p[0].toUpperCase() + p.slice(1)), h('div', { class: 'sub' }, linked ? t('Linked') : t('Not linked'))),
        linked ? h('button', { class: 'btn small', onclick: async () => { try { await api('DELETE', '/me/identities/' + encodeURIComponent(p)); state.user.providers = state.user.providers.filter(x => x !== p); render(); } catch (ex) { toast(ex.message); } } }, t('Unlink'))
          : h('a', { class: 'btn small', href: '/oidc/login?link=1&provider=' + encodeURIComponent(p) }, t('Link'))); }))));
  const langSel = h('select', { 'aria-label': t('Language'), onchange: e => { lang = e.target.value; localStorage.setItem('rdl-lang', lang); render(); } },
    h('option', { value: 'en', selected: lang === 'en' }, 'English'), h('option', { value: 'tr', selected: lang === 'tr' }, 'Türkçe'));
  langSel.style.width = 'auto';
  const now = Date.now() / 1000, deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  if (timeZone && !zones.includes(timeZone)) zones.unshift(timeZone);
  const fmtSel = h('select', { name: 'fmt', onchange: e => { dateFmt = e.target.value; localStorage.setItem('rdl-date', dateFmt); render(); } },
    [['auto', t('Automatic')], ['dmy', ''], ['iso', ''], ['mdy', '']].map(([v, l]) => h('option', { value: v, selected: dateFmt === v }, [l, when(now, v)].filter(Boolean).join(': '))));
  const zoneSel = h('select', { name: 'tz', onchange: e => { timeZone = e.target.value; timeZone ? localStorage.setItem('rdl-tz', timeZone) : localStorage.removeItem('rdl-tz'); render(); } },
    h('option', { value: '', selected: !timeZone }, t('This device ({0})', deviceZone)), zones.map(z => h('option', { value: z, selected: timeZone === z }, z)));
  panels.push(h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Date and time'))),
    h('div', { class: 'pad' }, field(t('Date format'), fmtSel), field(t('Time zone'), zoneSel, t('Both are kept in this browser and apply to every date the console shows.')))));
  panels.push(h('section', { class: 'panel' }, h('header', null, h('h2', null, t('Language')), langSel, h('button', { class: 'btn small', onclick: signOut }, t('Sign out')))));
  main.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', null, t('Settings'))), panels));
}

// ---------- start ----------
addEventListener('hashchange', () => (state.user || route().view === 'invite') && render());
(async () => {
  try {
    const b = await api('GET', '/bootstrap');
    state.providers = b.providers || [];
    state.version = b.version;
    if (b.user) return afterLogin(b.user);
  } catch { /* show the sign-in form */ }
  render();
})();
