## Памятка: `goal_type_id` для B2C (firstRun/recalculate)

Фронт **не придумывает** новые id. В `payload.goals[].goal_type_id` можно отправлять **только**:

- **1** — Пенсия / Госпенсия (`PensionCalculator`)
- **2** — Пассивный доход (`PassiveIncomeCalculator`)
- **3** — Инвестиции / «Сохранить и приумножить» (`InvestmentCalculator`)
- **4** — Прочие цели (квартира/дом/ипотека/образование/авто/путешествие/бизнес/другое) (`OtherGoalCalculator`)
- **5** — Защита жизни / страхование (`LifeInsuranceCalculator`)
- **7** — Финансовый резерв (`FinReserveCalculator`)
- **8** — Рента с капитала (`RentCalculator`)

### Что запрещено

`6`, `9`, `10`, `11`, `12`, `13`… — **старьё/мусор**. В новых данных их **не используем**.

### Где на фронте задаётся маппинг

Файл: `src/utils/GoalImages.ts` → массив `GOAL_GALLERY_ITEMS`.

Там `typeId` карточки **равен** `goal_type_id`, который уходит в `firstRun` из `src/components/CJMFlow.tsx`.

