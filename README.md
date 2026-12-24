# 🌐 Decky Localization Badge (`decky-lang-badge`)

![Localization Badge promotional illustration](docs/media/preview.png)

[![GitHub stars](https://img.shields.io/github/stars/yataktyni/decky-lang-badge?style=flat&logo=github)](https://github.com/yataktyni/decky-lang-badge/stargazers)
[![Latest Release](https://img.shields.io/github/v/release/yataktyni/decky-lang-badge?color=brightgreen&label=latest%20release)](https://github.com/yataktyni/decky-lang-badge/releases/latest)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)

[🇬🇧 English](#-english) • [🇺🇦 Українська](#-українська) • [🇷🇺 Русский](#-русский)

---

## 📷 Screenshots / Скриншоти

**Steam Deck library / Бібліотека Steam Deck**

![Language badges on Steam Deck library covers](docs/media/screenshots/library.png)

<details>
<summary>More screenshots / Більше скриншотів</summary>

**Home and game pages / Головна та сторінки ігор**

![Ukrainian language badges on the Steam Deck home screen](docs/media/screenshots/home-ukrainian.png)

![English language badges on the Steam Deck home screen](docs/media/screenshots/home-english.png)

![Official language badge on a Steam Deck game page](docs/media/screenshots/game-english.png)

![Community translation badge and LBK on a Steam Deck game page](docs/media/screenshots/game-community.png)

**Steam Store wishlist / Список бажаного Steam**

![LBK translation badges on Steam Store wishlist cards](docs/media/screenshots/wishlist-lbk.png)

**LBK Launcher integration / Інтеграція LBK Launcher**

![Available translation with an option to open LBK Launcher](docs/media/screenshots/lbk-install.png)

![Installed translation with an available update and Kuli link](docs/media/screenshots/lbk-update.png)

**Plugin settings / Налаштування плагіна**

![General settings including localization language](docs/media/screenshots/settings-general.png)

![Badge placement settings](docs/media/screenshots/settings-layout.png)

![Info tab with community links](docs/media/screenshots/settings-info.png)

</details>

## 🇬🇧 English

A [**Decky Loader**](https://github.com/SteamDeckHomebrew/decky-loader) plugin for Steam Deck that displays game localization badges across **Library & Home thumbnails**, **game detail pages**, and **Steam Store**. It supports **30 Steam languages** with full UI localization, automatic Steam Deck language detection, and deep community translation integration for Ukrainian (**Kuli.com.ua** & **LBK Launcher**).

### ✨ Features

- **LBK setup**: If the launcher is missing, install it from the plugin settings. When a saved catalog is available, the translation dialog also offers installation. Open LBK once to sync its catalog.
- **LBK achievement translations**: when Ukrainian and LBK integration are enabled, installed LBK achievement strings can be shown in Steam's library and notifications. The official LBK Bridge takes precedence when active. Install the achievement component in LBK Launcher first.

- **🌐 30 Steam Languages + Full UI Translation**: automatically detects your Steam Deck UI language (or lets you pick any of 30 languages manually) and translates the entire plugin interface and badge statuses.
- **🇷🇺 Russian**: a fully supported, free language with its own UI translation and community resources such as [Zone of Games](https://www.zoneofgames.ru/). No promo code or unlock required.
- **🖼️ Library & Home Cover Badges**: compact corner badges on game covers using instant local Steam `bitfield_supported_languages` detection (zero API spam), compatible with Home, Library, Search, Carousel/Gallery themes, and configurable to any of the 4 corners.
- **🎮 Game Page Badge**: clear status indicator (**Official**, **Installed**, **Community**, **None**) with customizable position, X/Y offsets, and automatic ProtonDB badge avoidance.
- **🛒 Steam Store Overlay**: displays a localization badge on game pages and supported Store and wishlist covers in Gaming Mode. Cover badges require both Store and thumbnail badges to be enabled. They show official support, available LBK translations, and previously cached community results; uncached official results load gradually as covers become visible.
- **🧩 Deep Ukrainian Community Integration (for 🇺🇦)**: detects the local [LBK Launcher](https://lbklauncher.com/) database (`lbk.db`), installed translations, and Steam Workshop localization subscriptions (`appworkshop_*.acf` + live `GetDownloadedWorkshopItems` sync), shows `✓` (installed), `⬆` (translation update available), and `🎙` (voiceover available), opens an in-Steam modal with team/version/progress details, launches LBK Launcher visibly via its Steam shortcut with automatic return-to-game on exit, prefers the Linux AppImage with one-time non-destructive Flatpak data migration, and falls back to [Kuli.com.ua](https://kuli.com.ua/).
- **🌍 Community Portals**: quick links in the Info tab for selected translation communities and guides for the chosen language.
- **🧭 Compact 3-Tab Settings UI**: organized into **General**, **Layout**, and **Info** tabs with `L1`/`R1` bumper tab switching and full gamepad/focus navigation so you never have to scroll through long lists in the Quick Access Menu.

### 🌐 Supported Languages (30)

🇺🇦 Ukrainian • 🇷🇺 Russian • 🇵🇱 Polish • 🇨🇿 Czech • 🇹🇷 Turkish • 🇧🇷 Portuguese (Brazil) • 🇵🇹 Portuguese • 🇪🇸 Spanish • 🌎 Spanish (LatAm) • 🇩🇪 German • 🇫🇷 French • 🇮🇹 Italian • 🇯🇵 Japanese • 🇰🇷 Korean • 🇨🇳 Simplified Chinese • 🇹🇼 Traditional Chinese • 🇳🇱 Dutch • 🇸🇪 Swedish • 🇩🇰 Danish • 🇫🇮 Finnish • 🇳🇴 Norwegian • 🇭🇺 Hungarian • 🇷🇴 Romanian • 🇧🇬 Bulgarian • 🇬🇷 Greek • 🇸🇦 Arabic • 🇹🇭 Thai • 🇻🇳 Vietnamese • 🇮🇩 Indonesian • 🇬🇧 English

### 📥 Installation

**Before you begin:** Install [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader) on your Steam Deck and return to Gaming Mode. This plugin is installed manually from a GitHub release; it is not currently listed in the Decky Plugin Store.

**Badge meanings:** Official means the selected language is reported as officially supported; Community means a matching community translation was found; Installed means an LBK translation is installed; None means no supported result was found. If a source is unavailable, a badge may be missing or information may be incomplete. The plugin reports availability and does not translate games itself.

#### Method 1: Decky Loader → Install from ZIP URL (Fastest, Recommended)

1. On Steam Deck, open **Decky Loader** (press `...`).
2. Open ⚙️ **Settings**, enable **Developer Mode** under General if it is off, then open **Developer**.
3. Under **Install Plugin from ZIP URL**, paste:

   ```text
   https://tinyurl.com/decky-lang-badge
   ```

   *(Direct GitHub URL: `https://github.com/yataktyni/decky-lang-badge/releases/latest/download/release.zip`)*
4. Confirm the installation. Open Decky from `...`, select **Decky Localization Badge**, and choose your language and display options.

#### Method 2: Install Plugin From File

1. Download `release.zip` from the [latest release](https://github.com/yataktyni/decky-lang-badge/releases/latest).
2. Open **Decky Loader** → ⚙️ **Settings** → **Developer** → **Install Plugin From File**.
3. Select the downloaded `release.zip`.

#### Method 3: Manual Installation

1. Download and extract `release.zip` from [Releases](https://github.com/yataktyni/decky-lang-badge/releases/latest).
2. Copy the `decky-lang-badge` folder to `/home/deck/homebrew/plugins/`.
3. Restart your Steam Deck, then open the plugin from Decky Loader.

### ⚙️ Settings Overview

- **⚙️ General**: Localization language (`Auto` or manual choice of 30 languages), Badge Type (`Icon + Text` / `Icon Only`), Library thumbnails toggle, Steam Store overlay toggle, and *(when 🇺🇦 Ukrainian is active)* LBK Launcher integration, 1-click install/launch, and catalog/cache refresh.
- **📍 Layout**: Game page badge corner & X/Y offsets, Thumbnail badge corner (4 corners), and Store badge X/Y offsets.
- **🔗 Info**: Language-specific translation portals & guides, GitHub source, contact link, 1-click plugin updater (downloads and installs the latest GitHub release), author credits, and version info.

### Installing community translations on Steam Deck

Community patches are made by independent authors, and installation differs by game. Check the patch's instructions and compatibility with your game version first. Back up saved games and files that the patch asks you to replace.

1. Switch to Desktop Mode, open the translation author's page, and download the patch for your game and language.
2. In Steam, open the game's properties and use **Installed Files > Browse** to find its files. Follow the patch author's instructions for copying files or running an installer. Some Windows installers need a compatible Proton environment; their instructions may be game-specific.
3. Start the game and check its language settings. Keep a copy of the original files so you can undo the patch if needed.

The plugin links to community resources but does not verify every patch or automatically install translations outside its Ukrainian LBK integration. Some patches or installers may not work on Steam Deck.

Community resources include [Kuli](https://kuli.com.ua/) and [LBK Launcher](https://lbklauncher.com/) (Ukrainian), [Zone of Games](https://www.zoneofgames.ru/) (Russian), [Graj Po Polsku](https://grajpopolsku.pl/) (Polish), [Lokalizace.net](https://lokalizace.net/), [PřekladyHer.eu](https://prekladyher.eu/), and [Herní Překlady](https://hernipreklady.cz/) (Czech), [Sirius Çeviri](https://siriusceviri.com/) and [Oyun Çeviri](https://www.oyunceviri.net/) (Turkish), [TraduSquare](https://tradusquare.es/) (Spanish), [Tribo Gamer](https://tribogamer.com/) and [Central de Traduções](https://www.centraldetraducoes.net.br/) (Brazilian Portuguese), [schote.biz](https://www.schote.biz/) (German), [TraductionJeux.com](https://traductionjeux.com/) (French), [RPG Italia](https://www.rpgitalia.net/) (Italian), [Magyarítások Portál](https://magyaritasok.hu/) (Hungarian), and [Việt Hóa Game](https://viethoagame.com/) (Vietnamese). See the [Turkish Steam Deck video guide](https://www.youtube.com/watch?v=lgaaOG7Avw8) and [Brazilian Portuguese video guide](https://www.youtube.com/watch?v=Gcs0ZD4eaWU) for examples.

### 🛠️ Building & Testing from Source

**Requirements:** Node.js 20+, pnpm, Python 3.11+ (for backend tests).

```bash
git clone https://github.com/yataktyni/decky-lang-badge.git
cd decky-lang-badge

# Frontend dependencies, tests & build
pnpm install
pnpm test:frontend
pnpm build

# Backend tests
python3 -m pip install -r requirements-dev.txt
pytest -q
```

### 🔗 Support & Links

- ❤️ [Support on Ko-fi](https://ko-fi.com/yataktyni/tip)
- 💚 [Crypto Donation (NOWPayments)](https://nowpayments.io/donation/yataktyni)
- 🐦 [X (Twitter)](https://x.com/yataktyni)
- 📦 [GitHub Repository](https://github.com/yataktyni/decky-lang-badge)
- 🖥️ [Desktop Steam & Browser Version (`steam-localization-badge`)](https://github.com/yataktyni/steam-localization-badge)
- 🎈 [Kuli.com.ua](https://kuli.com.ua/) • 🧩 [LBK Launcher](https://lbklauncher.com/) ([GitHub](https://github.com/Vadko/lbk-launcher))

### ⚖️ Credits & Disclaimer

- **[LBK Launcher](https://lbklauncher.com/)** is created by [Vadko](https://github.com/Vadko/lbk-launcher) and the Ukrainian localization community under **GNU GPL v3.0**. `Decky Localization Badge` (`decky-lang-badge`) is created by Yataktyni and is not affiliated with or endorsed by LBK Launcher. Achievement hooks are adapted from LBK Launcher commit `3cc24bc` under GPL-3.0-or-later. The integration reads local LBK data and opens official `lbk://` links; it can also install the official launcher.
- **[Kuli.com.ua](https://kuli.com.ua/)**, **Zone of Games**, **Graj Po Polsku**, **Lokalizace.net**, **PřekladyHer.eu**, **Herní Překlady**, **Sirius Çeviri**, **Oyun Çeviri**, **TraduSquare**, **Tribo Gamer**, **Central de Traduções**, **schote.biz**, **TraductionJeux.com**, **RPG Italia**, **Magyarítások Portál**, and **Việt Hóa Game** are independent community localization portals.
- All translations, catalogs, and trademarks (including Steam, Steam Deck, Valve, and Decky Loader) belong to their respective authors and owners.

---

## 🇺🇦 Українська

Плагін **Decky Localization Badge** (`decky-lang-badge`) для [**Decky Loader**](https://github.com/SteamDeckHomebrew/decky-loader) на Steam Deck, який показує бейджі локалізації на **мініатюрах у Бібліотеці та на Головній**, на **сторінках ігор** та в **магазині Steam**.

Підтримує **30 мов Steam** із повним перекладом інтерфейсу, автовизначенням мови Steam Deck та глибокою інтеграцією з українською спільнотою локалізаторів (**Kuli.com.ua** і **LBK Launcher**).

### ✨ Можливості

- **Налаштування LBK**: якщо лаунчер відсутній, встановіть його в налаштуваннях плагіна. Якщо локальний каталог збережено, кнопка встановлення також доступна у вікні перекладу. Після встановлення відкрийте LBK для синхронізації каталогу.
- **Переклад досягнень LBK**: коли вибрано українську мову та ввімкнено інтеграцію LBK, плагін може показувати встановлені тексти досягнень у бібліотеці та сповіщеннях Steam. Активний офіційний LBK Bridge має пріоритет. Спочатку встановіть компонент досягнень у LBK Launcher.

- **🌐 30 мов Steam + повний переклад інтерфейсу**: автоматичне визначення мови Steam Deck або ручний вибір у налаштуваннях; інтерфейс плагіна та підписи статусів одразу перекладаються на вибрану мову.
- **🇷🇺 Російська мова**: повністю підтримується без промокодів і розблокувань, з власним перекладом інтерфейсу та ресурсами спільноти, зокрема [Zone of Games](https://www.zoneofgames.ru/).
- **🖼️ Мініатюри у Бібліотеці та на Головній**: компактні позначки на обкладинках ігор із миттєвою локальною перевіркою через `bitfield_supported_languages` Steam (працює на Головній, у Бібліотеці, Пошуку та з темами каруселі/галереї, вибір будь-якого з 4 кутів).
- **🎮 Бейдж на сторінці гри**: чіткий статус (**Офіційна**, **Встановлено**, **Спільнота**, **Відсутня**) із гнучкими координатами X/Y та автоматичним уникненням накладання на ProtonDB.
- **🛒 Відображення в Steam Store**: показує бейдж локалізації на сторінках ігор і підтримуваних обкладинках магазину та списку бажаного в Gaming Mode. Для бейджів на обкладинках потрібно ввімкнути відображення і в магазині, і на мініатюрах. Вони показують офіційну підтримку, доступні переклади LBK та раніше закешовані результати спільноти; незакешовані офіційні результати завантажуються поступово для видимих обкладинок.
- **🧩 Інтеграція з LBK Launcher та Kuli.com.ua (для 🇺🇦)**: читає локальну базу `lbk.db`, встановлені українізатори та підписки зі Steam Workshop (`appworkshop_*.acf` і живе оновлення `GetDownloadedWorkshopItems`), показує `✓` (встановлено), `⬆` (є оновлення перекладу) та `🎙` (є українська озвучка), відкриває модалку з деталями команд і прогресу, запускає LBK Launcher прямо в Gaming Mode через Steam-ярлик із поверненням на сторінку гри після закриття, підтримує пріоритет AppImage з разовою міграцією даних із Flatpak та має резервний пошук на [Kuli.com.ua](https://kuli.com.ua/).
- **🌍 Портали спільнот**: швидкі посилання у вкладці «Інфо» на окремі спільноти перекладачів та посібники для вибраної мови.
- **🧭 Компактні налаштування у 3 табах**: **Загальні**, **Позиція**, **Інфо** з перемиканням табів кнопками `L1`/`R1` та повноцінною геймпад/фокус-навігацією без нескінченного скролу в Quick Access Menu.

### 📥 Встановлення

**Перед початком:** встановіть [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader) на Steam Deck і поверніться в Gaming Mode. Цей плагін встановлюється вручну з релізу GitHub, зараз його немає в Decky Plugin Store.

**Значення статусів:** «Офіційна» означає, що для вибраної мови вказано офіційну підтримку; «Спільнота» - знайдено відповідний переклад спільноти; «Встановлено» - переклад LBK уже встановлений; «Відсутня» - підтримку або переклад не знайдено. Якщо джерело недоступне, бейдж може не з’явитися або дані можуть бути неповними. Плагін показує наявність локалізації, а не перекладає гру самостійно.

#### Спосіб 1: Decky → Developer → Install Plugin from ZIP URL (найшвидший, рекомендовано)

1. На Steam Deck відкрийте **Decky Loader** (кнопка `...`).
2. Відкрийте ⚙️ **Налаштування**, за потреби увімкніть **Developer Mode** у розділі General, а потім відкрийте **Developer**.
3. Вставте в поле **Install Plugin from ZIP URL**:

   ```text
   https://tinyurl.com/decky-lang-badge
   ```

   *(Пряме посилання GitHub: `https://github.com/yataktyni/decky-lang-badge/releases/latest/download/release.zip`)*
4. Підтвердьте встановлення. Відкрийте Decky кнопкою `...`, виберіть **Decky Localization Badge** і налаштуйте мову та відображення.

#### Спосіб 2: Встановлення з файлу

1. Завантажте `release.zip` з [останнього релізу](https://github.com/yataktyni/decky-lang-badge/releases/latest).
2. Відкрийте **Decky Loader** → ⚙️ **Налаштування** → **Developer** → **Install Plugin From File**.
3. Виберіть завантажений `release.zip`.

#### Спосіб 3: Ручне встановлення

1. Завантажте й розпакуйте `release.zip` із [релізів](https://github.com/yataktyni/decky-lang-badge/releases/latest).
2. Скопіюйте папку `decky-lang-badge` до `/home/deck/homebrew/plugins/`.
3. Перезапустіть Steam Deck і відкрийте плагін у Decky Loader.

### ⚙️ Налаштування

- **⚙️ Загальні**: мова локалізації, тип бейджа, відображення на мініатюрах і в магазині Steam. Для української також доступні інтеграція з LBK Launcher, його встановлення та запуск і оновлення каталогу й кешу.
- **📍 Позиція**: розташування й відступи бейджа на сторінці гри та в магазині, кут бейджа на мініатюрах.
- **🔗 Інфо**: ресурси перекладацьких спільнот і посібники для вибраної мови, GitHub, контакт автора, оновлення плагіна в один клік (завантажує й розгортає останній реліз із GitHub), інформація про автора та версія плагіна.

### Встановлення перекладів спільноти на Steam Deck

Переклади створюють незалежні автори, а спосіб встановлення залежить від гри. Перевірте інструкції та сумісність перекладу з вашою версією гри. Збережіть резервні копії збережень і файлів, які потрібно замінити.

1. Перейдіть у Desktop Mode, відкрийте сторінку автора перекладу та завантажте потрібний переклад для своєї гри.
2. У Steam відкрийте властивості гри й виберіть **Встановлені файли > Огляд**, щоб знайти її файли. Дотримуйтеся інструкцій автора щодо копіювання файлів або запуску інсталятора. Деяким інсталяторам Windows потрібне сумісне середовище Proton, а кроки можуть відрізнятися залежно від гри.
3. Запустіть гру та перевірте її налаштування мови. Зберігайте копії оригінальних файлів, щоб за потреби скасувати зміни.

Плагін надає посилання на ресурси спільнот, але не перевіряє кожен переклад і не встановлює переклади автоматично, окрім української інтеграції з LBK. Деякі переклади й інсталятори можуть не працювати на Steam Deck.

Ресурси спільнот: [Kuli](https://kuli.com.ua/) і [LBK Launcher](https://lbklauncher.com/) (українська), [Zone of Games](https://www.zoneofgames.ru/) (російська), [Graj Po Polsku](https://grajpopolsku.pl/) (польська), [Lokalizace.net](https://lokalizace.net/), [PřekladyHer.eu](https://prekladyher.eu/) і [Herní Překlady](https://hernipreklady.cz/) (чеська), [Sirius Çeviri](https://siriusceviri.com/) і [Oyun Çeviri](https://www.oyunceviri.net/) (турецька), [TraduSquare](https://tradusquare.es/) (іспанська), [Tribo Gamer](https://tribogamer.com/) і [Central de Traduções](https://www.centraldetraducoes.net.br/) (бразильська португальська), [schote.biz](https://www.schote.biz/) (німецька), [TraductionJeux.com](https://traductionjeux.com/) (французька), [RPG Italia](https://www.rpgitalia.net/) (італійська), [Magyarítások Portál](https://magyaritasok.hu/) (угорська) та [Việt Hóa Game](https://viethoagame.com/) (в'єтнамська). Приклади відеопосібників: [турецькою](https://www.youtube.com/watch?v=lgaaOG7Avw8) та [бразильською португальською](https://www.youtube.com/watch?v=Gcs0ZD4eaWU).

### 🛠️ Збірка й тестування з вихідного коду

**Вимоги:** Node.js 20+, pnpm, Python 3.11+ для тестів backend.

```bash
git clone https://github.com/yataktyni/decky-lang-badge.git
cd decky-lang-badge

# Залежності, тести та збірка frontend
pnpm install
pnpm test:frontend
pnpm build

# Тести backend
python3 -m pip install -r requirements-dev.txt
pytest -q
```

### 🔗 Підтримка та посилання

- ❤️ [Підтримати на Ko-fi](https://ko-fi.com/yataktyni/tip)
- 💚 [Підтримати криптовалютою через NOWPayments](https://nowpayments.io/donation/yataktyni)
- 🐦 [X (Twitter)](https://x.com/yataktyni)
- 📦 [Репозиторій на GitHub](https://github.com/yataktyni/decky-lang-badge)
- 🖥️ [Версія для десктопного Steam і браузерів (`steam-localization-badge`)](https://github.com/yataktyni/steam-localization-badge)
- 🎈 [Kuli.com.ua](https://kuli.com.ua/) • 🧩 [LBK Launcher](https://lbklauncher.com/) ([GitHub](https://github.com/Vadko/lbk-launcher))

### ⚖️ Подяки та відмова від відповідальності

- **[LBK Launcher](https://lbklauncher.com/)** створений [Vadko](https://github.com/Vadko/lbk-launcher) та українською спільнотою локалізаторів за ліцензією **GNU GPL v3.0**. Автор плагіна: Yataktyni. Плагін не афілійований із LBK Launcher. Код показу досягнень адаптовано з LBK Launcher, коміт `3cc24bc`, за ліцензією GPL-3.0-or-later. Інтеграція читає локальні дані LBK і відкриває офіційні `lbk://` посилання; також можна встановити офіційний лаунчер.
- **[Kuli.com.ua](https://kuli.com.ua/)** та [Zone of Games](https://www.zoneofgames.ru/) — незалежні портали спільнот локалізації.
- Усі права на переклади, каталоги та торговельні марки (включно з Steam, Steam Deck, Valve та Decky Loader) належать їхнім відповідним авторам і правовласникам.

---

## 🇷🇺 Русский

Плагин **Decky Localization Badge** (`decky-lang-badge`) для [**Decky Loader**](https://github.com/SteamDeckHomebrew/decky-loader) на Steam Deck показывает бейджи локализации на **миниатюрах в Библиотеке и на Главной**, на **страницах игр** и в **магазине Steam**.

Поддерживает **30 языков Steam** (включая русский) с полным переводом интерфейса плагина, автоматическим определением языка Steam Deck и глубокой интеграцией с украинским сообществом локализаторов (**Kuli.com.ua** и **LBK Launcher**).

### ✨ Возможности

- **🌐 30 языков Steam + полный перевод интерфейса**: автоматическое определение языка Steam Deck или ручной выбор в настройках; интерфейс плагина и подписи статусов сразу переключаются на выбранный язык, включая русский.
- **🇷🇺 Русский**: полностью свободный язык без промокодов и разблокировок, с ресурсами сообщества, например [Zone of Games](https://www.zoneofgames.ru/).
- **🖼️ Бейджи на обложках**: компактные уголковые бейджи на обложках игр с мгновенной локальной проверкой `bitfield_supported_languages` Steam, работает на Главной, в Библиотеке, в Поиске и с темами карусели.
- **🎮 Бейдж на странице игры**: статус (**Официальный**, **Установлено**, **Сообщество**, **Отсутствует**) с настраиваемой позицией и смещениями X/Y и автоматическим избеганием бейджа ProtonDB.
- **🛒 Оверлей в Steam Store**: бейдж локализации на страницах игр и обложках магазина и списка желаемого в Gaming Mode.
- **🧩 Интеграция с LBK Launcher и Kuli.com.ua (для 🇺🇦)**: чтение локальной базы `lbk.db`, установленных украинских переводов и подписок Steam Workshop, запуск LBK Launcher в Gaming Mode и резервный поиск на [Kuli.com.ua](https://kuli.com.ua/).

### ⚙️ Настройки

- **⚙️ Общие**: язык локализации (`Авто` или ручной выбор из 30 языков), тип бейджа, отображение на миниатюрах и в магазине Steam; для украинской доступны интеграция с LBK Launcher, его установка и запуск, а также обновление каталога и кеша.
- **📍 Позиция**: угол и смещения бейджа на странице игры и в магазине, угол бейджа на миниатюрах.
- **🔗 Инфо**: ресурсы переводческих сообществ и руководства для выбранного языка, исходный код на GitHub, контакт автора, обновление плагина в один клик, информация об авторе и версия плагина.

Подробности также на [English](#-english) и [Українська](#-українська).

---

## 📊 Project statistics / Статистика проєкту

[![Release downloads / Завантаження релізів](https://img.shields.io/github/downloads/yataktyni/decky-lang-badge/total)](https://github.com/yataktyni/decky-lang-badge/releases)

[![Release download history / Історія завантажень](https://release-monitor.com/chart/yataktyni/decky-lang-badge.svg?range=month&theme=dark)](https://release-monitor.com/#/yataktyni/decky-lang-badge)

[![Star history / Історія зірок](https://repostars.dev/api/embed?repo=yataktyni/decky-lang-badge&theme=dark)](https://repostars.dev/?repos=yataktyni/decky-lang-badge&theme=dark)

---

## 📄 License

Copyright © 2025–2026 Yataktyni.

This project is licensed under the [GNU General Public License v3.0 (GPL-3.0)](LICENSE). Any forks or derivative works must preserve copyright notices and remain open source under GPL-3.0.
