# Документація схеми бази даних

## Діаграма сутність-зв'язок (ERD)

![alt text](image.png)

---

## Опис таблиць

### Таблиця: `players`

**Призначення:** Зберігає профілі тенісисток WTA (основні біографічні дані, ігровий стиль та поточний статус кар'єри).

**Стовпці:**

| Стовпець           | Тип                  | Обмеження   | Опис                                                                      |
| ------------------ | -------------------- | ----------- | ------------------------------------------------------------------------- |
| `player_id`        | UUID                 | PRIMARY KEY | Унікальний ідентифікатор гравчині                                         |
| `first_name`       | VARCHAR(100)         | NOT NULL    | Ім'я гравчині                                                             |
| `last_name`        | VARCHAR(100)         | NOT NULL    | Прізвище гравчині                                                         |
| `country_code`     | CHAR(3)              | NOT NULL    | Код країни (3 літери)                                                     |
| `date_of_birth`    | DATE                 | NOT NULL    | Дата народження                                                           |
| `birth_place`      | VARCHAR(100)         | NOT NULL    | Місце народження                                                          |
| `height_cm`        | INT                  | NULL        | Зріст у сантиметрах                                                       |
| `plays_hand`       | `plays_hand_type`    | NOT NULL    | Робоча рука (`Right`, `Left`, `Ambidextrous`)                             |
| `back_hand`        | `back_hand_type`     | NOT NULL    | Удар зліва (`One_handed` / `"One-handed"`, `Two_handed` / `"Two-handed"`) |
| `photo_url`        | TEXT                 | NULL        | Посилання на фотографію гравчині                                          |
| `turning_pro_year` | INT                  | NULL        | Рік переходу в професіонали                                               |
| `career_status`    | `career_status_type` | NOT NULL    | Статус кар'єри (`Active`, `Retired`)                                      |

**Індекси:**

- Первинний ключ на `player_id`.

**Зв'язки:**

- Один-до-багатьох з `coaches` (`player_id`, `onUpdate: NoAction`)
- Один-до-багатьох з `matches` по трьох ролях: `player1_id` (`onDelete: Cascade`), `player2_id` (`onDelete: Cascade`) та `winner_id` (`onUpdate: NoAction`)
- Один-до-багатьох з `playermatchstatistics` (`player_id`, `onDelete: Cascade`)
- Один-до-багатьох з `playerrankinghistory` (`player_id`, `onDelete: Cascade`)
- Один-до-багатьох з `playertitles` (`player_id`, `onDelete: Cascade`)

---

### Таблиця: `coaches`

**Призначення:** Зберігає інформацію про тренерів та їхню прив'язку до гравчинь.

**Стовпці:**

| Стовпець       | Тип          | Обмеження                       | Опис                                         |
| -------------- | ------------ | ------------------------------- | -------------------------------------------- |
| `coach_id`     | UUID         | PRIMARY KEY                     | Унікальний ідентифікатор тренера             |
| `player_id`    | UUID         | NULL, FK -> `players.player_id` | Ідентифікатор гравчині (може бути відсутнім) |
| `first_name`   | VARCHAR(100) | NOT NULL                        | Ім'я тренера                                 |
| `last_name`    | VARCHAR(100) | NOT NULL                        | Прізвище тренера                             |
| `country_code` | CHAR(3)      | NOT NULL                        | Код країни тренера (3 літери)                |

**Індекси:**

- Первинний ключ на `coach_id`.

**Зв'язки:**

- Багато-до-одного з `players` через `player_id` (`onUpdate: NoAction`, зв'язок опціональний).

---

### Таблиця: `playerrankinghistory`

**Призначення:** Зберігає історію позицій у рейтингу та очок гравчинь на конкретні дати.

**Стовпці:**

| Стовпець       | Тип  | Обмеження                           | Опис                                     |
| -------------- | ---- | ----------------------------------- | ---------------------------------------- |
| `ranking_id`   | UUID | PRIMARY KEY                         | Унікальний ідентифікатор запису рейтингу |
| `player_id`    | UUID | NOT NULL, FK -> `players.player_id` | Ідентифікатор гравчині                   |
| `rank`         | INT  | NOT NULL                            | Позиція гравчині в рейтингу              |
| `points`       | INT  | NOT NULL                            | Кількість рейтингових очок               |
| `ranking_date` | DATE | NOT NULL                            | Дата фіксації рейтингу                   |

**Індекси:**

- Первинний ключ на `ranking_id`
- Унікальний складений індекс `unique_player_data_rank` на `(player_id, ranking_date)`

**Зв'язки:**

- Багато-до-одного з `players` через `player_id` (`onDelete: Cascade`, `onUpdate: NoAction`).

---

### Таблиця: `tournaments`

**Призначення:** Зберігає загальну інформацію про тенісні турніри WTA.

**Стовпці:**

| Стовпець          | Тип                   | Обмеження        | Опис                                                                                                                                                          |
| ----------------- | --------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tournament_id`   | UUID                  | PRIMARY KEY      | Унікальний ідентифікатор турніру                                                                                                                              |
| `tournament_name` | VARCHAR(150)          | UNIQUE, NOT NULL | Унікальна назва турніру                                                                                                                                       |
| `category`        | `tournament_category` | NOT NULL         | Категорія турніру (`Grand_Slam` / `"Grand Slam"`, `WTA_1000` / `"WTA 1000"`, `WTA_500` / `"WTA 500"`, `WTA_250` / `"WTA 250"`, `WTA_Finals` / `"WTA Finals"`) |
| `surface`         | `court_surface`       | NOT NULL         | Покриття корту турніру (`Hard`, `Clay`, `Grass`, `Carpet`)                                                                                                    |
| `country_code`    | CHAR(3)               | NOT NULL         | Код країни проведення (3 літери)                                                                                                                              |
| `city`            | VARCHAR(100)          | NOT NULL         | Місто проведення турніру                                                                                                                                      |

**Індекси:**

- Первинний ключ на `tournament_id`
- Унікальний індекс `tournaments_name_unique` на `tournament_name`

**Зв'язки:**

- Один-до-багатьох з `courts` (`tournament_id`, `onDelete: Cascade`)
- Один-до-багатьох з `tournamenteditions` (`tournament_id`, `onDelete: Cascade`)

---

### Таблиця: `tournamenteditions`

**Призначення:** Описує конкретні щорічні розіграші турнірів (рік та дати проведення).

**Стовпці:**

| Стовпець        | Тип  | Обмеження                                   | Опис                                       |
| --------------- | ---- | ------------------------------------------- | ------------------------------------------ |
| `edition_id`    | UUID | PRIMARY KEY                                 | Унікальний ідентифікатор розіграшу турніру |
| `tournament_id` | UUID | NOT NULL, FK -> `tournaments.tournament_id` | Ідентифікатор базового турніру             |
| `start_date`    | DATE | NOT NULL                                    | Дата початку розіграшу                     |
| `end_date`      | DATE | NOT NULL                                    | Дата завершення розіграшу                  |
| `year`          | INT  | NOT NULL                                    | Рік проведення розіграшу                   |

**Індекси:**

- Первинний ключ на `edition_id`
- Унікальний складений індекс `unique_tournament_year` на `(tournament_id, year)`

**Зв'язки:**

- Багато-до-одного з `tournaments` через `tournament_id` (`onDelete: Cascade`, `onUpdate: NoAction`)
- Один-до-багатьох з `matches` (`edition_id`, `onDelete: Cascade`)
- Один-до-одного / один-до-багатьох з боку `tournamenteditions` до `playertitles` (`edition_id` унікальний у `playertitles`, `onDelete: Cascade`)

---

### Таблиця: `courts`

**Призначення:** Зберігає інформацію про корти, закріплені за турнірами.

**Стовпці:**

| Стовпець        | Тип          | Обмеження                                   | Опис                           |
| --------------- | ------------ | ------------------------------------------- | ------------------------------ |
| `court_id`      | UUID         | PRIMARY KEY                                 | Унікальний ідентифікатор корту |
| `court_name`    | VARCHAR(100) | NOT NULL                                    | Назва корту                    |
| `tournament_id` | UUID         | NOT NULL, FK -> `tournaments.tournament_id` | Ідентифікатор турніру          |

**Індекси:**

- Первинний ключ на `court_id`.

**Зв'язки:**

- Багато-до-одного з `tournaments` через `tournament_id` (`onDelete: Cascade`, `onUpdate: NoAction`)
- Один-до-багатьох з `matches` (`court_id`, `onUpdate: NoAction`, зв'язок опціональний)

---

### Таблиця: `matches`

**Призначення:** Зберігає дані про тенісні матчі в межах розіграшів турнірів (учасників, раунд, статус, переможця, час, тривалість і корт).

**Стовпці:**

| Стовпець           | Тип            | Обмеження                                       | Опис                                                                            |
| ------------------ | -------------- | ----------------------------------------------- | ------------------------------------------------------------------------------- |
| `match_id`         | UUID           | PRIMARY KEY                                     | Унікальний ідентифікатор матчу                                                  |
| `player1_id`       | UUID           | NOT NULL, FK -> `players.player_id`             | Ідентифікатор першої гравчині                                                   |
| `player2_id`       | UUID           | NOT NULL, FK -> `players.player_id`             | Ідентифікатор другої гравчині                                                   |
| `winner_id`        | UUID           | NULL, FK -> `players.player_id`                 | Ідентифікатор переможниці матчу                                                 |
| `round`            | `match_round`  | NOT NULL                                        | Раунд матчу (`R128`, `R64`, `R32`, `R16`, `Quarterfinal`, `Semifinal`, `Final`) |
| `status`           | `match_status` | NOT NULL, DEFAULT `Scheduled`                   | Статус матчу (`Scheduled`, `Live`, `Finished`, `Retired`, `Walkover`)           |
| `match_date`       | TIMESTAMPTZ(6) | NULL                                            | Дата і час проведення матчу з часовою зоною                                     |
| `duration_minutes` | INT            | NULL                                            | Тривалість матчу у хвилинах                                                     |
| `court_id`         | UUID           | NULL, FK -> `courts.court_id`                   | Ідентифікатор корту                                                             |
| `edition_id`       | UUID           | NOT NULL, FK -> `tournamenteditions.edition_id` | Ідентифікатор розіграшу турніру                                                 |

**Індекси:**

- Первинний ключ на `match_id` (та перевірочні обмеження check constraints на рівні БД, зазначені в схемі).

**Зв'язки:**

- Багато-до-одного з `tournamenteditions` через `edition_id` (`onDelete: Cascade`, `onUpdate: NoAction`)
- Багато-до-одного з `courts` через `court_id` (`onUpdate: NoAction`, зв'язок опціональний)
- Багато-до-одного з `players` через `player1_id` (`onDelete: Cascade`, `onUpdate: NoAction`)
- Багато-до-одного з `players` через `player2_id` (`onDelete: Cascade`, `onUpdate: NoAction`)
- Багато-до-одного з `players` через `winner_id` (`onUpdate: NoAction`, зв'язок опціональний)
- Один-до-багатьох з `matchsets` (`match_id`, `onDelete: Cascade`)
- Один-до-багатьох з `playermatchstatistics` (`match_id`, `onDelete: Cascade`)
- Один-до-багатьох з `match_comments` (`match_id`, `onDelete: Cascade`)

---

### Таблиця: `matchsets`

**Призначення:** Зберігає по-сетовий рахунок матчів та показники тай-брейків.

**Стовпці:**

| Стовпець           | Тип  | Обмеження                          | Опис                                       |
| ------------------ | ---- | ---------------------------------- | ------------------------------------------ |
| `set_id`           | UUID | PRIMARY KEY                        | Унікальний ідентифікатор сету              |
| `match_id`         | UUID | NOT NULL, FK -> `matches.match_id` | Ідентифікатор матчу                        |
| `set_number`       | INT  | NOT NULL                           | Порядковий номер сету в матчі              |
| `player1_games`    | INT  | NOT NULL                           | Кількість виграних геймів першою гравчинею |
| `player2_games`    | INT  | NOT NULL                           | Кількість виграних геймів другою гравчинею |
| `player1_tiebreak` | INT  | NULL                               | Очки першої гравчині на тай-брейку         |
| `player2_tiebreak` | INT  | NULL                               | Очки другої гравчині на тай-брейку         |

**Індекси:**

- Первинний ключ на `set_id`
- Унікальний складений індекс `unique_match_set` на `(match_id, set_number)`

**Зв'язки:**

- Багато-до-одного з `matches` через `match_id` (`onDelete: Cascade`, `onUpdate: NoAction`).

---

### Таблиця: `playermatchstatistics`

**Призначення:** Зберігає детальну ігрову статистику кожної гравчині в межах конкретного матчу.

**Стовпці:**

| Стовпець                     | Тип  | Обмеження                           | Опис                                       |
| ---------------------------- | ---- | ----------------------------------- | ------------------------------------------ |
| `stat_id`                    | UUID | PRIMARY KEY                         | Унікальний ідентифікатор запису статистики |
| `match_id`                   | UUID | NOT NULL, FK -> `matches.match_id`  | Ідентифікатор матчу                        |
| `player_id`                  | UUID | NOT NULL, FK -> `players.player_id` | Ідентифікатор гравчині                     |
| `aces`                       | INT  | NULL, DEFAULT `0`                   | Кількість ейсів                            |
| `double_faults`              | INT  | NULL, DEFAULT `0`                   | Кількість подвійних помилок                |
| `first_serves_in`            | INT  | NULL, DEFAULT `0`                   | Кількість вдалих перших подач              |
| `first_serve_points_won`     | INT  | NULL, DEFAULT `0`                   | Виграні розіграші на першій подачі         |
| `first_serves_total`         | INT  | NULL, DEFAULT `0`                   | Загальна кількість перших подач            |
| `second_serve_points_won`    | INT  | NULL, DEFAULT `0`                   | Виграні розіграші на другій подачі         |
| `second_serve_points_total`  | INT  | NULL, DEFAULT `0`                   | Загальна кількість других подач            |
| `break_points_converted`     | INT  | NULL, DEFAULT `0`                   | Реалізовані брейк-пойнти                   |
| `break_points_saved`         | INT  | NULL, DEFAULT `0`                   | Відіграні брейк-пойнти                     |
| `break_points_opportunities` | INT  | NULL, DEFAULT `0`                   | Зароблені можливості для брейку            |
| `break_points_faced`         | INT  | NULL, DEFAULT `0`                   | Брейк-пойнти на власній подачі             |
| `total_points_won`           | INT  | NULL, DEFAULT `0`                   | Загальна кількість виграних очок у матчі   |

**Індекси:**

- Первинний ключ на `stat_id`
- Унікальний складений індекс `unique_player_match_stat` на `(match_id, player_id)`

**Зв'язки:**

- Багато-до-одного з `matches` через `match_id` (`onDelete: Cascade`, `onUpdate: NoAction`)
- Багато-до-одного з `players` через `player_id` (`onDelete: Cascade`, `onUpdate: NoAction`)

---

### Таблиця: `playertitles`

**Призначення:** Фіксує здобуті гравчинями титули у розіграшах турнірів.

**Стовпці:**

| Стовпець     | Тип  | Обмеження                                               | Опис                            |
| ------------ | ---- | ------------------------------------------------------- | ------------------------------- |
| `title_id`   | UUID | PRIMARY KEY                                             | Унікальний ідентифікатор титулу |
| `player_id`  | UUID | NOT NULL, FK -> `players.player_id`                     | Ідентифікатор чемпіонки         |
| `edition_id` | UUID | UNIQUE, NOT NULL, FK -> `tournamenteditions.edition_id` | Ідентифікатор розіграшу турніру |

**Індекси:**

- Первинний ключ на `title_id`
- Унікальний індекс `unique_edition_champion` на `edition_id` (один чемпіонський титул на розіграш)
- Унікальний складений індекс `unique_player_edition_title` на `(player_id, edition_id)`

**Зв'язки:**

- Багато-до-одного з `players` через `player_id` (`onDelete: Cascade`, `onUpdate: NoAction`)
- Багато-до-одного з `tournamenteditions` через `edition_id` (`onDelete: Cascade`, `onUpdate: NoAction`)

---

### Таблиця: `users`

**Призначення:** Зберігає облікові записи користувачів системи.

**Стовпці:**

| Стовпець        | Тип          | Обмеження             | Опис                                                   |
| --------------- | ------------ | --------------------- | ------------------------------------------------------ |
| `user_id`       | UUID         | PRIMARY KEY           | Унікальний ідентифікатор користувача                   |
| `username`      | VARCHAR(100) | UNIQUE, NOT NULL      | Унікальне ім'я користувача                             |
| `email`         | VARCHAR(150) | UNIQUE, NOT NULL      | Унікальна електронна пошта користувача                 |
| `password_hash` | VARCHAR(255) | NOT NULL              | Хешований пароль користувача                           |
| `created_at`    | TIMESTAMP(6) | NULL, DEFAULT `now()` | Час створення облікового запису                        |
| `deleted_at`    | TIMESTAMP(6) | NULL                  | Мітка часу м'якого видалення (`NULL` — активний запис) |

**Індекси:**

- Первинний ключ на `user_id`
- Унікальні обмеження/індекси на `username` та `email`
- Індекс `idx_users_deleted_at` на `deleted_at`

**Зв'язки:**

- Один-до-багатьох з `match_comments` (`user_id`, `onDelete: SetNull`, зв'язок опціональний)

---

### Таблиця: `match_comments`

**Призначення:** Зберігає коментарі користувачів до тенісних матчів.

**Стовпці:**

| Стовпець     | Тип       | Обмеження                          | Опис                                                                           |
| ------------ | --------- | ---------------------------------- | ------------------------------------------------------------------------------ |
| `comment_id` | UUID      | PRIMARY KEY                        | Унікальний ідентифікатор коментаря                                             |
| `match_id`   | UUID      | NOT NULL, FK -> `matches.match_id` | Ідентифікатор матчу, до якого залишено коментар                                |
| `user_id`    | UUID      | NULL, FK -> `users.user_id`        | Ідентифікатор автора коментаря (може стати `NULL` після видалення користувача) |
| `content`    | TEXT      | NOT NULL                           | Текст коментаря                                                                |
| `created_at` | TIMESTAMP | NOT NULL, DEFAULT `now()`          | Час створення коментаря                                                        |

**Індекси:**

- Первинний ключ на `comment_id`.

**Зв'язки:**

- Багато-до-одного з `matches` через `match_id` (`onDelete: Cascade`)
- Багато-до-одного з `users` через `user_id` (`onDelete: SetNull`)

---

## Рішення щодо дизайну

### Чому обрали цю структуру схеми

Схема побудована навколо предметної області WTA-тенісу та розділена на логічні домени: довідники/сутності турнірів (`tournaments`, `tournamenteditions`, `courts`), гравчинь і кар'єри (`players`, `coaches`, `playerrankinghistory`, `playertitles`), перебігу й статистики поєдинків (`matches`, `matchsets`, `playermatchstatistics`) та користувацької взаємодії (`users`, `match_comments`). Виділення `tournamenteditions` окремо від `tournaments` дозволяє зберігати незмінні атрибути турніру (назву, категорію, локацію) та водночас вести історію щорічних розіграшів із різними датами й результатами. Використання `UUID` для первинних ключів уникає колізій при генерації ідентифікаторів на рівні застосунку та під час тестування.

### Досягнутий рівень нормалізації

Схема відповідає **3NF (третій нормальній формі)**:

- Кожна таблиця має первинний ключ, атомарні значення полів та відсутні повторювані групи.
- Атрибути, що залежать від конкретної події чи періоду, винесені в окремі таблиці (`playerrankinghistory` для історії рейтингу, `matchsets` для по-сетового рахунку, `playermatchstatistics` для статистики гравчині в матчі, `tournamenteditions` для розіграшу за рік), що усуває надлишковість і потенційні аномалії оновлення.
- Для фіксованих доменних категорій (`match_round`, `match_status`, `plays_hand_type`, `back_hand_type`, `career_status_type`, `court_surface`, `tournament_category`) застосовано типізовані `enum` у PostgreSQL.

### Зроблені компроміси

- **Зв'язок `match_comments` із `users` через `onDelete: SetNull` та nullable `user_id`:** при видаленні або очищенні акаунту користувача коментарі зберігаються в історії матчу без втрати контексту обговорення, але втрачають пряму прив'язку до автора (`user_id` стає `NULL`).
- **Кілька зовнішніх ключів із `matches` на `players` (`player1_id`, `player2_id`, `winner_id`):** дозволяє однозначно фіксувати обох учасниць і переможницю в одному рядку матчу, хоча вимагає акуратної обробки каскадних/некаскадних видалень на рівні сервісів і БД.
- **Обмеження цілісності частини бізнес-правил на рівні сервісу / check constraints:** частина правил (наприклад, коректність станів матчу, нарахування титулу чемпіонки, валідація дат чи значень) контролюється в сервісному шарі та чек-обмеженнях БД, що дає гнучкість у бізнес-логіці, але вимагає додаткових інтеграційних тестів.

### Стратегія індексування

- **Первинні ключі (`UUID`)** у всіх таблицях забезпечують швидкий точковий пошук за ідентифікатором.
- **Унікальні індекси та складені унікальні обмеження** захищають цілісність даних і прискорюють перевірки дублікатів: `tournaments_name_unique` (`tournament_name`), `unique_tournament_year` (`tournament_id, year`), `unique_match_set` (`match_id, set_number`), `unique_player_match_stat` (`match_id, player_id`), `unique_player_data_rank` (`player_id, ranking_date`), `unique_edition_champion` (`edition_id`), `unique_player_edition_title` (`player_id, edition_id`), а також унікальні обмеження на `username` і `email` у `users`.
- **Індекс `idx_users_deleted_at` на `users.deleted_at`** пришвидшує вибірку та фонове/періодичне видалення м'яко видалених записів користувачів.
