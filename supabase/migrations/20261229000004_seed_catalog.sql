-- ============================================================================
-- Hive Modded MC — Seed Ranks, Capes & Store Catalog (Migration 004)
-- Currency rate: 1 GEL = 100 Hive Coins (HC)
-- ============================================================================

insert into public.ranks (id, name, color, badge_bg, priority, can_upload_custom_cape, description_ka, description_en, description_ru)
values
  ('default',   'PLAYER',  '#A1A1AA', 'rgba(161,161,170,0.12)', 0,  false, 'სტანდარტული მოთამაშის რანგი', 'Standard player rank', 'Стандартный ранг игрока'),
  ('nectar',    'NECTAR',  '#22C55E', 'rgba(34,197,94,0.15)',   10, false, 'დაწყებითი პრემიუმ რანგი', 'Starter supporter rank', 'Стартовый ранг поддержки'),
  ('pollen',    'POLLEN',  '#38BDF8', 'rgba(56,189,248,0.15)',  20, false, 'მოწინავე მოთამაშის რანგი', 'Advanced player rank', 'Продвинутый ранг'),
  ('honey',     'HONEY',   '#FFB800', 'rgba(255,184,0,0.18)',   30, false, 'ყველაზე პოპულარული რანგი', 'Most popular supporter rank', 'Самый популярный ранг'),
  ('amber',     'AMBER',   '#FF8A00', 'rgba(255,138,0,0.18)',   40, true,  'ძლიერი მოდირებული ბონუსები', 'Strong modded perks & custom cape', 'Мощные бонусы и свой плащ'),
  ('royal',     'ROYAL',   '#C084FC', 'rgba(192,132,252,0.18)', 50, true,  'ელიტური სერვერული სტატუსი', 'Elite server status & custom cape', 'Элитный статус и свой плащ'),
  ('hive_plus', 'HIVE+',   '#FACC15', 'rgba(250,204,21,0.22)',  60, true,  'უმაღლესი VIP რანგი', 'Ultimate VIP rank & all perks', 'Максимальный VIP-ранг')
on conflict (id) do nothing;

insert into public.capes (id, name_ka, name_en, name_ru, description_ka, description_en, description_ru, category, storage_path, required_rank_id, price_hc, is_purchasable)
values
  ('default-honey',  'თაფლის კლასიკა',   'Classic Honey',    'Классический мёд',   'ყველა მოთამაშისთვის უფასო', 'Free for every player', 'Бесплатно для всех', 'default', 'capes/default-honey.png', null, 0, false),
  ('rank-royal',     'სამეფო ფრთები',    'Royal Wings',      'Королевские крылья', 'ROYAL და HIVE+ მფლობელებისთვის', 'Exclusive to ROYAL & HIVE+', 'Только для ROYAL и HIVE+', 'rank', 'capes/rank-royal.png', 'royal', null, false),
  ('premium-amber',  'ქარვის ბრწყინვა',   'Amber Radiance',   'Янтарное сияние',    'პრემიუმ მოსასხამი ოქროსფერი ნათებით', 'Premium glowing amber cape', 'Премиум-плащ с янтарным сиянием', 'premium', 'capes/premium-amber.png', null, 800, true),
  ('seasonal-winter','ზამთრის სკა',       'Winter Hive',      'Зимний улей',        'სეზონური 2026 გამოშვება', 'Seasonal 2026 winter edition', 'Сезонный выпуск Зима 2026', 'seasonal', 'capes/seasonal-winter.png', null, 600, true),
  ('event-champion', 'ტურნირის ჩემპიონი','Event Champion',   'Чемпион ивента',     'სერვერის ტურნირის ჯილდო', 'Awarded to tournament winners', 'Награда победителям турнира', 'event', 'capes/event-champion.png', null, null, false),
  ('limited-founder','დამფუძნებელი',      'Founder Edition',  'Издание основателя', 'შეზღუდული სერია — პირველი სეზონი', 'Limited Season 1 founder cape', 'Лимитированный плащ 1 сезона', 'limited', 'capes/limited-founder.png', null, null, false),
  ('admin-core',     'ადმინისტრაცია',     'Staff Core',       'Плащ персонала',     'მხოლოდ სერვერის გუნდისთვის', 'Reserved for Hive Modded MC staff', 'Только для команды сервера', 'admin', 'capes/admin-core.png', null, null, false)
on conflict (id) do nothing;

insert into public.products (id, category, name_ka, name_en, name_ru, description_ka, description_en, description_ru, price_hc, price_gel, bonus_hc, grants_rank_id, grants_cape_id, color, badge, is_real_money_only)
values
  ('nectar',    'ranks',     'NECTAR რანგი',   'NECTAR Rank',     'Ранг NECTAR',    'სასტარტო პრემიუმ ბონუსები', 'Starter supporter perks', 'Стартовые бонусы', 500, 5, 0, 'nectar', null, '#22C55E', null, false),
  ('pollen',    'ranks',     'POLLEN რანგი',   'POLLEN Rank',     'Ранг POLLEN',    'დამატებითი სახლები და კიტები', 'Extra homes and kits', 'Доп. дома и киты', 1000, 10, 0, 'pollen', null, '#38BDF8', null, false),
  ('honey',     'ranks',     'HONEY რანგი',    'HONEY Rank',      'Ранг HONEY',     'ყველაზე პოპულარული პაკეტი', 'Most popular rank bundle', 'Самый популярный ранг', 1500, 15, 0, 'honey', null, '#FFB800', 'popular', false),
  ('amber',     'ranks',     'AMBER რანგი',    'AMBER Rank',      'Ранг AMBER',     'საკუთარი მოსასხამის ატვირთვა', 'Unlocks custom cape upload', 'Открывает свой плащ', 2500, 25, 0, 'amber', null, '#FF8A00', null, false),
  ('royal',     'ranks',     'ROYAL რანგი',    'ROYAL Rank',      'Ранг ROYAL',     'ელიტური სტატუსი და Royal Cape', 'Elite status + Royal cape', 'Элитный статус + плащ', 4000, 40, 0, 'royal', 'rank-royal', '#C084FC', null, false),
  ('hive_plus', 'ranks',     'HIVE+ რანგი',    'HIVE+ Rank',      'Ранг HIVE+',     'მაქსიმალური VIP პრივილეგიები', 'Ultimate VIP privileges', 'Максимальные VIP-права', 6000, 60, 0, 'hive_plus', 'rank-royal', '#FACC15', 'topTier', false),
  ('coins-500', 'coins',     '500 Hive Coins', '500 Hive Coins',  '500 Hive Coins', 'ბალანსის შევსება (₾5)', 'Top up balance (₾5)', 'Пополнение (₾5)', 500, 5, 0, null, null, '#FFB800', null, true),
  ('coins-1500','coins',     '1,500 Hive Coins','1,500 Hive Coins','1,500 Hive Coins','+150 ბონუს მონეტა (₾15)', '+150 bonus HC (₾15)', '+150 бонус HC (₾15)', 1500, 15, 150, null, null, '#FF8A00', '+150', true),
  ('cape-amber','cosmetics', 'Amber Radiance Cape', 'Amber Radiance Cape', 'Плащ Amber Radiance', 'პრემიუმ მანათობელი მოსასხამი', 'Glowing amber cosmetic cape', 'Светящийся янтарный плащ', 800, 8, 0, null, 'premium-amber', '#FF8A00', null, false),
  ('cape-winter','cosmetics','Winter Hive Cape', 'Winter Hive Cape', 'Плащ Winter Hive', 'სეზონური 2026 მოსასხამი', 'Seasonal 2026 winter cape', 'Сезонный зимний плащ', 600, 6, 0, null, 'seasonal-winter', '#38BDF8', null, false),
  ('key-honey', 'keys',      'Honey Crate Key','Honey Crate Key', 'Ключ Honey Crate','3× საგანძურის გასაღები', '3× Honey crate keys', '3× ключа сокровищницы', 350, 3.5, 0, null, null, '#FFB800', null, false),
  ('nick-bypass','services', 'Cooldown Reset', 'Nickname Cooldown Reset', 'Сброс кулдауна ника', 'ნიკნეიმის ლოდინის დროის განულება', 'Reset 30-day nickname cooldown', 'Сброс 30-дневного ожидания', 400, 4, 0, null, null, '#A1A1AA', null, false)
on conflict (id) do nothing;
