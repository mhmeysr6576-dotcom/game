# Sokak 3D

Tarayıcıda çalışan, mobil öncelikli 3D 3v3 sokak futbolu oyunu. Harici oyun motoru veya npm bağımlılığı yoktur; 3D sahne doğrudan WebGL ile çizilir.

## Özellikler

- Altı karakterden üç oyuncuyla kadro kurma
- Her karakterin farklı özel gücü: hız, kalkan, güçlü şut, mıknatıs, takım hızı ve şok
- 3v3 yapay zekâ, top kontrolü, pas, şut ve oyuncu değiştirme
- 90 saniyelik maçlar, goller ve tekrar maç
- WebGL perspektif kamera, ışıklandırma, 3D saha, kale, binalar ve karakterler
- Dokunmatik joystick ve mobil kontrol düğmeleri

## Çalıştırma

Projeyi bir statik sunucuyla açıp tarayıcıda `index.html` adresini ziyaret edin:

```bash
python3 -m http.server 8080
```

Ardından `http://localhost:8080` adresini açın.

## Kontroller

- Sol joystick ile hareket et.
- `Şut` ve `Pas` düğmelerini kullan.
- Karakterin özel gücünü `Güç` düğmesiyle aktive et.
- `Değiştir` ile topa en yakın takım arkadaşını kontrol et.
- Klavye: `WASD`/ok tuşları hareket, `F` şut, `Q` pas, `E` güç, `Tab` oyuncu değiştirme, `P`/`Esc` duraklatma.
