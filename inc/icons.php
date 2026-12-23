<?php
/**
 * Иллюстрации для преимуществ, шагов и «Как мы работаем». Нарисованы для сайта, 64×64.
 * Классы: a — кирпичный цвет, b — светлый тон, w — белый, остальное — линия текущим цветом.
 */
const ICONS = [
    'bend' => ['Гнётся', '<path class="b" d="M6 14l21 8q5 2 10 0l21-8v34l-21 8q-5 2-10 0L6 48z"/><path class="a" d="M6 14l11 4.200v11.300L6 25.300zM47 18.200L58 14v11.300l-11 4.200zM22 31.500l5 1.900q5 2 10 0l5-1.900v11.300l-5 1.900q-5 2-10 0l-5-1.900zM6 36.700l11 4.200v11.300L6 48z"/><path d="M6 14l21 8q5 2 10 0l21-8v34l-21 8q-5 2-10 0L6 48zM6 25.300l21 8q5 2 10 0l21-8M6 36.700l21 8q5 2 10 0l21-8M17 18.200v11.300M47 18.200v11.300M22 31.500v11.300M42 31.500v11.300M17 40.900v11.300M47 40.900v11.300"/>'],
    'light' => ['Лёгкий', '<path class="b" d="M14 50C8 28 26 8 56 6c2 26-14 46-42 44z"/><path class="a" d="M14 50C42 52 58 32 56 6 40 18 26 32 14 50z"/><path d="M14 50C8 28 26 8 56 6c2 26-14 46-42 44zM6 58C18 38 32 24 46 15M23 37l-9-3M31 28l-8-6M27 33l14 5M35 24.500l15 3"/>'],
    'knife' => ['Легко резать и клеить', '<path class="b" d="M6 36h52v20H6z"/><path class="a" d="M6 36h15v10H6zM43 46h15v10H43z"/><path d="M29 36H6v20h52V36H37M6 46h20M38 46h20M21 36v10M43 46v10M14 46v10"/><path stroke-dasharray="1 4" d="M32 42v14"/><g transform="rotate(28 32 38)"><path class="a" d="M27 2h11v20H27z"/><path class="w" d="M28.500 22h8v7l-4 10-4-5z"/><path d="M27 2h11v20H27zM28.500 22v12l4 5 4-10v-7M32.500 7v9"/></g>'],
    'wall' => ['Кирпичная кладка', '<path class="b" d="M8 10h48v44H8z"/><path class="a" d="M8 10h20v11H8zM38 21h18v11H38zM8 32h20v11H8zM18 43h20v11H18z"/><path d="M8 10h48v44H8zM8 21h48M8 32h48M8 43h48M28 10v11M48 10v11M18 21v11M38 21v11M28 32v11M48 32v11M18 43v11M38 43v11"/>'],
    'mesh' => ['Лист на сетке', '<path class="dim" d="M6 10v44M16 10v44M26 10v44M36 10v44M46 10v44M56 10v44M6 10h52M6 21h52M6 32h52M6 43h52M6 54h52"/><path class="a" d="M10 13h20v9H10zM22 40h20v9H22z"/><path class="w" d="M34 13h20v9H34zM22 26.500h20v9H22z"/><path d="M10 13h20v9H10zM34 13h20v9H34zM22 26.500h20v9H22zM22 40h20v9H22z"/>'],
    'home' => ['Дом', '<path class="b" d="M12 28L32 12l20 16v28H12z"/><path class="a" d="M12 36h12v10H12zM42 28h10v10H42zM42 46h10v10H42zM44 10h6v10l-6-5z"/><path d="M6 32L32 10l26 22M12 27v29h40V27M44 20V10h6v15M26 56V38h12v18M12 36h14M12 46h14M38 38h14M38 46h14"/>'],
    'fan' => ['Палитра цветов', '<path class="w" d="M10 8h16v48H10z"/><path class="b" d="M26 20l12-11 11 12-23 22z"/><path class="a" d="M26 40h30v16H22z"/><path d="M10 8h16v48H10zM10 20h16M10 32h16M26 20l12-11 11 12-23 22M39 40h17v16H18M26 40h13"/><circle cx="18" cy="48" r="2.500"/>'],
    'factory' => ['Производство', '<path class="b" d="M8 30l14-10v10l14-10v10l14-10v36H8z"/><path class="a" d="M8 44h42v12H8zM50 10h8v46h-8z"/><path d="M8 56V30l14-10v10l14-10v10l14-10v36M4 56h56M50 56V10h8v46M8 44h42M22 44v12M36 44v12M16 36h4M28 36h4M40 36h4"/>'],
    'shield' => ['Гарантия', '<path class="b" d="M32 6l22 8v16c0 14-9 23-22 28C19 53 10 44 10 30V14z"/><path class="a" d="M32 6l22 8v16c0 14-9 23-22 28z"/><path d="M32 6l22 8v16c0 14-9 23-22 28C19 53 10 44 10 30V14z"/><path class="tick" d="M22 31l7 7 14-15"/>'],
    'calc' => ['Калькулятор', '<path class="w" d="M14 6h36v52H14z"/><path class="b" d="M20 12h24v10H20z"/><path class="a" d="M38 28h6v24h-6z"/><path d="M14 6h36v52H14zM20 12h24v10H20zM38 28h6v24h-6zM20 28h6v6h-6zM29 28h5v6h-5zM20 37h6v6h-6zM29 37h5v6h-5zM20 46h14v6H20z"/>'],
    'send' => ['Заявка', '<path class="w" d="M8 14h36v42H8z"/><path class="a" d="M58 10L30 28l10 4 4 12z"/><path d="M44 24V14H8v42h36v-8M15 40h14M15 47h20M15 23h12M58 10L30 28l10 4 4 12zM58 10L40 32"/>'],
    'truck' => ['Доставка', '<path class="b" d="M4 16h34v30H4z"/><path class="a" d="M10 34h14v8H10zM17 26h14v8H17z"/><path class="w" d="M38 26h12l10 10v10H38z"/><path d="M12 46H4V16h34v30H24M50 46h10V36L50 26H38v20M48 26v10h12M10 34h14v8H10zM17 26h14v8H17z"/><circle class="w" cx="18" cy="48" r="6"/><circle class="w" cx="45" cy="48" r="6"/>'],
    'people' => ['Клиенты', '<path class="b" d="M6 10h26v46H6z"/><path class="a" d="M34 56V46a12 12 0 0 1 24 0v10z"/><circle class="w" cx="46" cy="24" r="8"/><path d="M34 56H6V10h26v26M12 18h5M21 18h5M12 27h5M21 27h5M12 36h5M21 36h5M15 56V46h8v10M34 56V46a12 12 0 0 1 24 0v10z"/>'],
    'chat' => ['Консультация', '<path class="b" d="M6 8h38v26H22l-9 9v-9H6z"/><path class="a" d="M26 40h20V24h12v24h-6v8l-9-8H26z"/><path d="M6 8h38v26H22l-9 9v-9H6zM14 17h22M14 25h14M26 40v8h17l9 8v-8h6V24H50"/>'],
    'calendar' => ['Сроки', '<path class="w" d="M8 12h48v44H8z"/><path class="a" d="M8 12h48v12H8z"/><path d="M8 12h48v44H8zM8 24h48M20 6v11M44 6v11"/><path class="tick2" d="M22 40l7 7 14-14"/>'],
    'grow' => ['Развитие', '<path class="b" d="M6 44h16v12H6zM24 32h16v24H24z"/><path class="a" d="M42 20h16v36H42z"/><path d="M6 44h16v12H6zM24 32h16v24H24zM24 44h16M42 20h16v36H42zM42 32h16M42 44h16M6 30L26 12M16 11h11v11"/>'],
    'card' => ['Оплата', '<path class="b" d="M14 8h44v30H14z"/><path class="w" d="M6 20h44v32H6z"/><path class="a" d="M6 27h44v8H6z"/><path d="M14 20V8h44v30h-8M6 20h44v32H6zM6 27h44M6 35h44M12 44h12M38 44h6"/>'],
];

/** Какая иллюстрация подходит к пункту: выбранная в админке или подобранная по словам. */
function icon_for(array $item): string
{
    if (isset(ICONS[$item['icon'] ?? ''])) return $item['icon'];
    static $words = [
        'bend' => 'гнет|гибк|изгиб', 'light' => 'легк|невесом', 'mesh' => 'сетк|лист', 'knife' => 'монтир|монтаж|клеит|режет', 'wall' => 'кладк|рельеф|выглядит',
        'fan' => 'цвет|палитр|оттен|сери', 'home' => 'фасад|интерьер|дом', 'factory' => 'производств|завод', 'shield' => 'гарант|огн|надежн|прочн', 'calc' => 'посчит|калькул|расчет|объем',
        'send' => 'заявк', 'truck' => 'доставк|получ|отгруз', 'people' => 'лица|клиент|частн', 'chat' => 'консульт|помога|звон', 'calendar' => 'срок|врем', 'grow' => 'улучш|качеств|развив', 'card' => 'оплат|цен',
    ];
    foreach (['title', 'text'] as $f) {
        $s = str_replace('ё', 'е', mb_strtolower((string)($item[$f] ?? ''), 'UTF-8'));
        foreach ($words as $k => $re) if (preg_match('/(?<!\pL)(?:' . $re . ')/u', $s)) return $k;
    }
    return 'wall';
}

function icon_svg(string $key): string
{
    return '<svg class="pic" viewBox="0 0 64 64" aria-hidden="true">' . ICONS[$key][1] . '</svg>';
}
