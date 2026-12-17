### Запит: Аналітика трисетових матчів та середньої кількості сетів за покриттям або раундом (`getThreeSetAnalytics`)

**Бізнес-питання:**
Яка частка завершених матчів триває 3 сети та яка середня кількість сетів за матч у розрізі покриття корту (`surface`) або раунду турніру (`round`), і як ці групи ранжуються за інтенсивністю/тривалістю у сетах?

**SQL-запит:**

```sql
WITH match_set_counts AS (
    SELECT
        m.match_id,
        m.round,
        t.surface,
        COUNT(ms.set_id) AS sets_count
    FROM matches m
    JOIN tournamenteditions te
        ON te.edition_id = m.edition_id
    JOIN tournaments t
        ON t.tournament_id = te.tournament_id
    LEFT JOIN matchsets ms
        ON ms.match_id = m.match_id
    WHERE m.status = 'Finished'
    GROUP BY
        m.match_id,
        m.round,
        t.surface
),
grouped_metrics AS (
    SELECT
        surface AS group_key,
        COUNT(*) AS total_matches,
        COUNT(*) FILTER (WHERE sets_count = 3) AS three_set_matches,
        COALESCE(SUM(sets_count), 0) AS total_sets,
        ROUND(
            (COUNT(*) FILTER (WHERE sets_count = 3)::numeric / NULLIF(COUNT(*), 0)) * 100,
            2
        ) AS three_set_rate_pct,
        ROUND(
            COALESCE(SUM(sets_count), 0)::numeric / NULLIF(COUNT(*), 0),
            2
        ) AS avg_sets_per_match
    FROM match_set_counts
    GROUP BY surface
)
SELECT
    ROW_NUMBER() OVER (ORDER BY avg_sets_per_match DESC) AS rank,
    group_key AS key,
    total_matches,
    three_set_matches,
    total_sets,
    three_set_rate_pct,
    avg_sets_per_match
FROM grouped_metrics
ORDER BY avg_sets_per_match DESC;
```

### Запит: Компактне зведення завантаженості та тривалості матчів на кортах (`getCourtsSummaryCompact`)

**Бізнес-питання:**
Скільки матчів проведено на кожному корті, яка середня, мінімальна та максимальна тривалість матчів у хвилинах, до якого турніру та покриття належить корт, і який рейтинг завантаженості він має в межах свого покриття?

**SQL-запит:**

```sql
WITH court_match_stats AS (
    SELECT
        m.court_id,
        COUNT(m.match_id) AS matches_count,
        COALESCE(AVG(m.duration_minutes), 0) AS avg_duration_min,
        COALESCE(MIN(m.duration_minutes), 0) AS min_duration_min,
        COALESCE(MAX(m.duration_minutes), 0) AS max_duration_min
    FROM matches m
    WHERE m.court_id IS NOT NULL
    GROUP BY m.court_id
    HAVING COUNT(m.match_id) >= 1
)
SELECT
    c.court_id,
    c.court_name,
    t.surface,
    t.tournament_name,
    cms.matches_count,
    cms.avg_duration_min,
    cms.min_duration_min,
    cms.max_duration_min,
    ROW_NUMBER() OVER (
        PARTITION BY t.surface
        ORDER BY cms.matches_count DESC
    ) AS rank_in_surface
FROM court_match_stats cms
JOIN courts c
    ON c.court_id = cms.court_id
JOIN tournaments t
    ON t.tournament_id = c.tournament_id
ORDER BY cms.matches_count DESC;
```
