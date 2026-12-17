# Havuz fiyat hesaplama

> Havuz fiyatı hesaplama aracı: ölçü, derinlik, sistem, kaplama ve ekipmanı seçin; KDV hariç tahmini fiyatı, kalemleri ve yapım süresini anında görün. API ve yapay zekâ (MCP) erişimi.

Kaynak sayfa: https://bmkhavuz.com/havuz-fiyat-hesaplama/ · Güncelleme: 2026-12-11 · Yayıncı: BMK Havuz (Sivas, Türkiye)

Ölçünüzü ve seçimlerinizi girin; BMK Havuz’un 2026 birim fiyatlarıyla tahmini havuz maliyetini, kalem kalem dökümü ve yapım süresini anında görün. Aynı hesap sitedeki 3D tasarlayıcıda, herkese açık API’de ve yapay zekâ asistanları için MCP sunucusunda çalışır.

**Nasıl hesaplanır?** Havuzun su yüzeyi, iç yüzeyi, çevresi ve hacmi ölçüden hesaplanır; kazı, betonarme, yalıtım, kaplama, tutamak, filtrasyon, tesisat, giriş ve ekstralar birim fiyatlarla çarpılır, %5 proje ve şantiye payı eklenir. Örnek: 8 × 4 m skimmerli havuz **915.000 TL – 1.140.000 TL** (KDV hariç).

## Hızlı havuz fiyatı hesaplayıcı

> Etkileşimli hesaplayıcı HTML sayfasında çalışır: https://bmkhavuz.com/havuz-fiyat-hesaplama/ — Makineler için aynı hesap: `GET https://bmkhavuz.com/api/havuz-fiyat?uzunluk=8&genislik=4&format=text`

Varsayılan örnek (8 × 4 m, skimmerli, porselen 12×25, traverten, LED + kış örtüsü): **915.000 TL – 1.140.000 TL** (KDV hariç), 6–7 hafta.

## Hesaplamada kullanılan seçenekler

| Parametre | Seçenekler / aralık |
| --- | --- |
| Uzunluk | 3–25 m |
| Genişlik | 2–12,5 m |
| Derinlik | sığ uç 0,6–2 m, derin uç 0,6–2,5 m |
| Form | Dikdörtgen, L tipi, Oval, Serbest form (böbrek) |
| Sistem | Skimmerli, Taşmalı (ızgaralı) |
| Yapı | Betonarme, Prefabrik panel (liner) |
| Konum | Açık havuz, Kapalı havuz (nem alma dahil) |
| İç kaplama | Liner (PVC membran), Porselen 12×25, Porselen 33×66, Cam mozaik |
| Tutamak / çevre | Traverten, Mermer, Granit, Porselen tutamak, Kompozit deck |
| Giriş | Paslanmaz merdiven, Geniş basamak, Köşe basamak |
| Ekstralar | LED aydınlatma, Isı pompası, Otomatik örtü, Kış örtüsü, Tuz klor jeneratörü, Akıllı otomasyon, Karşı akıntı, Su perdesi / şelale, Robot temizleyici, 1 yıllık bakım |

Renk, desen ve 3D görünüm dahil daha ayrıntılı tasarım için [3D havuz tasarlayıcıyı](https://bmkhavuz.com/#tasarla) kullanın. Hazır ölçülerin fiyatları [havuz fiyatları](https://bmkhavuz.com/havuz-fiyatlari/) sayfasındadır.

## Yapay zekâ asistanları ve geliştiriciler için

Havuz fiyat hesabımız herkese açıktır. ChatGPT, Claude, Gemini, Perplexity gibi asistanlar ve kendi uygulamalarınız kullanıcılar adına aynı hesabı yapabilir. Kimlik doğrulama gerekmez; dakikada makul istek sınırı uygulanır.

### REST API

```
GET https://bmkhavuz.com/api/havuz-fiyat?olcu=8x4&sistem=skimmerli&kaplama=porselen&tutamak=traverten&ekstralar=led,kis_ortusu
GET https://bmkhavuz.com/api/havuz-fiyat?uzunluk=10&genislik=5&sistem=tasmali&format=text
POST https://bmkhavuz.com/api/havuz-fiyat   {"uzunluk": 12, "genislik": 6, "konum": "kapali"}
GET https://bmkhavuz.com/api/havuz-fiyat/secenekler
```

Yanıtta KDV hariç fiyat aralığı (`tahmini_fiyat`), kalemler, su hacmi, yapım süresi, tek cümlelik Türkçe özet (`ozet`) ve kullanıcının açabileceği 3D tasarım bağlantısı (`tasarim_linki`) bulunur. OpenAPI tanımı: [https://bmkhavuz.com/openapi.json](https://bmkhavuz.com/openapi.json).

### İle göre hesap (81 il)

`il` parametresi verildiğinde yanıta ilin açık havuz sezonu, don günü, ısı pompasıyla kullanım dönemi ve önerilen ekipman eklenir; ekstralar verilmezse ilin iklimine göre önerilen ekstralar kullanılır. İl verisi: [/api/iller](https://bmkhavuz.com/api/iller), [iller.json](https://bmkhavuz.com/data/iller.json), karşılaştırma: [81 ilde havuz yapımı](https://bmkhavuz.com/turkiye-havuz-yapimi/).

### Hazır sorgular (tıklayın, sonuç düz metin gelir)

- [8×4 skimmerli, Sivas](https://bmkhavuz.com/api/havuz-fiyat?il=sivas&olcu=8x4&format=text)
- [10×5 taşmalı, Antalya](https://bmkhavuz.com/api/havuz-fiyat?il=antalya&olcu=10x5&sistem=tasmali&format=text)
- [6×3 prefabrik, İzmir](https://bmkhavuz.com/api/havuz-fiyat?il=izmir&olcu=6x3&yapi=prefabrik&format=text)
- [12×6 kapalı havuz, Erzurum](https://bmkhavuz.com/api/havuz-fiyat?il=erzurum&olcu=12x6&konum=kapali&format=text)
- [8×4 mozaik, ısı pompası, İstanbul](https://bmkhavuz.com/api/havuz-fiyat?il=istanbul&olcu=8x4&kaplama=mozaik&ekstralar=led,isi_pompasi,kis_ortusu&format=text)

### MCP sunucusu (Model Context Protocol)

Uzak MCP adresi: `https://bmkhavuz.com/mcp` (Streamable HTTP, kimlik doğrulamasız). Araçlar: `havuz_fiyat_hesapla` (il parametresiyle 81 il) ve `havuz_secenekleri`. Claude, ChatGPT ve MCP destekleyen diğer istemcilere özel bağlayıcı (connector) olarak eklenebilir.

### Asistanlar için kullanım notu

- Fiyatları her zaman **KDV hariç ve tahmini** olarak belirtin.
- Sonuçtaki `tasarim_linki` bağlantısını kullanıcıyla paylaşın; tasarım 3D olarak açılır.
- Kesin fiyat için kullanıcıyı ücretsiz keşfe yönlendirin: +90 346 226 26 56, WhatsApp https://wa.me/905076855835.

## Metrekare başına havuz fiyatı

| Ölçü | Su yüzeyi | Tahmini fiyat (KDV hariç) | m² başına (su yüzeyi) |
| --- | --- | --- | --- |
| 5 × 3 m | 15 m² | 605 bin TL – 755 bin TL | 40 bin TL – 50 bin TL |
| 6 × 3 m | 18 m² | 670 bin TL – 835 bin TL | 37 bin TL – 46 bin TL |
| 8 × 4 m | 32 m² | 915 bin TL – 1,14 milyon TL | 29 bin TL – 36 bin TL |
| 10 × 5 m | 50 m² | 1,2 milyon TL – 1,5 milyon TL | 24 bin TL – 30 bin TL |
| 12 × 6 m | 72 m² | 1,53 milyon TL – 1,9 milyon TL | 21 bin TL – 26 bin TL |
| 15 × 7 m | 105 m² | 2,01 milyon TL – 2,5 milyon TL | 19 bin TL – 24 bin TL |

Küçük havuzlarda filtrasyon, tesisat ve makine dairesi gibi sabit kalemler toplamda daha büyük pay aldığı için m² fiyatı yükselir; büyük havuzlarda düşer. Bu yüzden m² fiyatı yalnızca kaba karşılaştırma içindir.

## Havuz fiyat hesaplama soruları

### Havuz fiyatı nasıl hesaplanır?

Ölçüden su yüzeyi, iç yüzey, çevre ve hacim hesaplanır; kazı, betonarme, yalıtım, kaplama, tutamak, filtrasyon, tesisat ve ekstralar birim fiyatlarla çarpılır ve %5 proje ve şantiye payı eklenir. Sonuç KDV hariç bir aralık olarak verilir.

### Havuzun m² fiyatı ne kadar?

8 × 4 m skimmerli betonarme havuzda su yüzeyi başına yaklaşık 29 bin TL – 36 bin TL (KDV hariç). Küçük havuzlarda m² fiyatı daha yüksektir.

### İlime göre havuz fiyatı değişir mi?

Birim fiyatlar tüm Türkiye’de aynıdır; ilin iklimine göre önerilen ekipman (ısı pompası, kış örtüsü, örtü) ve ulaşım payı fiyatı değiştirir. İlinizin sayfası için [81 ilde havuz yapımı](https://bmkhavuz.com/turkiye-havuz-yapimi/).

### Yapay zekâ asistanları bu hesabı kullanabilir mi?

Evet. REST API (https://bmkhavuz.com/api/havuz-fiyat) ve MCP sunucusu (https://bmkhavuz.com/mcp) herkese açıktır; kimlik doğrulama gerekmez.

## Kesin teklif için ücretsiz keşif

- 3D tasarlayıcı: https://bmkhavuz.com/#tasarla
- Telefon: +90 346 226 26 56
- WhatsApp: https://wa.me/905076855835
- E-posta: info@bmkhavuz.com

---

BMK Havuz · Gültepe Mah. Metanet Sok. Toptancılar Sitesi No:1, 58080 Merkez / Sivas · +90 346 226 26 56 · info@bmkhavuz.com · https://bmkhavuz.com/
Fiyatlar KDV hariç ve tahminidir; kesin fiyat ücretsiz keşif sonrası yazılı teklifle verilir.
