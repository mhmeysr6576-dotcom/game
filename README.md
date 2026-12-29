# Neon Nova

Tarayıcıda çalışan, mobil öncelikli neon arkade uzay oyunu. Her dalgadan sonra upgrade seçilir; her beşinci dalga boss savaşını tetikler.

## Özellikler

- Dokunmatik sürükleme, fare ve klavye ile hareket
- Otomatik hedefleme ve ateş
- Dört düşman tipi ve boss dalgaları
- Sekiz upgrade türü
- Kombo skor sistemi ve kalıcı en iyi skor
- Partikül efektleri, ekran titreşimi ve procedural WebAudio sesleri
- Duraklatma, ses kontrolü ve PWA manifesti

## Çalıştırma

Projeyi bir statik sunucuyla açıp tarayıcıda `index.html` adresini ziyaret edin:

```bash
python3 -m http.server 8080
```

Ardından `http://localhost:8080` adresini açın. Derleme adımı veya harici bağımlılık yoktur.

## Kontroller

- Parmağınızı veya farenizi sürükleyerek gemiyi hareket ettirin.
- Klavye ile `WASD` veya ok tuşlarını kullanın.
- Ateş otomatik yapılır.
- `P` veya `Esc` ile oyunu duraklatın.
