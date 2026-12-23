<?php
/**
 * Иллюстрации для преимуществ, шагов и «Как мы работаем». Нарисованы для сайта, 64×64.
 * Классы: a — кирпичный цвет, b — светлый тон, w — белый, s — с контуром, остальное — линия текущим цветом.
 */
const ICONS = [
    'bend' => ['Гнётся', '<path class="b" d="M6 14l21 8q5 2 10 0l21-8v34l-21 8q-5 2-10 0L6 48z"/><path class="a" d="M6 14l11 4.200v11.300L6 25.300zM47 18.200L58 14v11.300l-11 4.200zM22 31.500l5 1.900q5 2 10 0l5-1.900v11.300l-5 1.900q-5 2-10 0l-5-1.900zM6 36.700l11 4.200v11.300L6 48z"/><path d="M6 14l21 8q5 2 10 0l21-8v34l-21 8q-5 2-10 0L6 48zM6 25.300l21 8q5 2 10 0l21-8M6 36.700l21 8q5 2 10 0l21-8M17 18.200v11.300M47 18.200v11.300M22 31.500v11.300M42 31.500v11.300M17 40.900v11.300M47 40.900v11.300"/>'],
    'light' => ['Лёгкий', '<path class="b s" d="M14 50C8 28 26 8 56 6c2 26-14 46-42 44z"/><path class="a s" d="M14 50Q32 25 56 6c2 26-14 46-42 44z"/><path d="M6 60l8-10M25.300 35.500L24 26M25.300 35.500l12 2M35.600 24.300L35 16M35.600 24.300l12 1.700"/>'],
    'knife' => ['Легко резать и клеить', '<path class="b s" d="M6 38h52v20H6z"/><path class="a s" d="M6 38h16v10H6zM48 48h10v10H48z"/><path d="M6 48h52M42 38v10M16 48v10"/><path d="M32 42.500v1.500M32 52.500v1.500"/><g transform="rotate(28 32 38)"><path class="w s" d="M28 20h8v8l-4 10-4-6z"/><path class="a s" d="M27 2h10v18H27z"/><path d="M32 7v8"/></g>'],
    'wall' => ['Кирпичная кладка', '<path class="b s" d="M8 10h48v44H8z"/><path class="a s" d="M8 10h20v11H8zM36 21h20v11H36zM8 32h20v11H8zM16 43h20v11H16z"/><path d="M8 21h48M8 32h48M8 43h48M48 10v11M16 21v11M48 32v11"/>'],
    'mesh' => ['Лист на сетке', '<path class="dim" d="M8 4v56M20 4v56M32 4v56M44 4v56M56 4v56M4 8h56M4 24h56M4 40h56M4 56h56"/><path class="a s" d="M10 11h20v10H10zM46 27h8v10h-8zM34 43h20v10H34z"/><path class="w s" d="M34 11h20v10H34zM10 27h8v10h-8zM10 43h20v10H10z"/><path class="b s" d="M22 27h20v10H22z"/>'],
    'home' => ['Дом', '<path class="a s" d="M42 9h7v17h-7z"/><path class="b s" d="M13 27l19-16 19 16v29H13z"/><path class="a s" d="M13 32h9v8h-9zM13 48h9v8h-9zM42 32h9v8h-9zM42 48h9v8h-9z"/><path class="w s" d="M26 38h12v18H26z"/><path d="M22 40v8M42 40v8M6 33l26-22 26 22"/>'],
    'fan' => ['Палитра цветов', '<path class="a s" d="M10 8h16v40H10z" transform="rotate(90 18 48)"/><path class="b s" d="M10 8h16v40H10z" transform="rotate(45 18 48)"/><path class="w s" d="M10 8h16v48H10z"/><path d="M10 20h16M10 32h16"/><circle cx="18" cy="48" r="2.500"/>'],
    'factory' => ['Производство', '<path class="b" d="M8 30l14-10v10l14-10v10l14-10v36H8z"/><path class="a" d="M8 44h42v12H8zM50 10h8v46h-8z"/><path d="M8 56V30l14-10v10l14-10v10l14-10v36M4 56h56M50 56V10h8v46M8 44h42M22 44v12M36 44v12M16 36h4M28 36h4M40 36h4"/>'],
    'shield' => ['Гарантия', '<path class="b" d="M32 6l22 8v16c0 14-9 23-22 28C19 53 10 44 10 30V14z"/><path class="a" d="M32 6l22 8v16c0 14-9 23-22 28z"/><path d="M32 6l22 8v16c0 14-9 23-22 28C19 53 10 44 10 30V14z"/><path class="tick" d="M22 31l7 7 14-15"/>'],
    'calc' => ['Калькулятор', '<path class="w s" d="M14 6h36v52H14z"/><path class="b s" d="M20 12h24v10H20z"/><path class="a s" d="M38 28h6v24h-6z"/><path d="M20 28h6v6h-6zM29 28h6v6h-6zM20 37h6v6h-6zM29 37h6v6h-6zM20 46h15v6H20z"/>'],
    'send' => ['Заявка', '<path class="w s" d="M8 18h42v40H8z"/><path d="M15 27h9M15 35h12M15 43h18M15 51h24"/><path class="a s" d="M58 8L30 26l10 5 5 11z"/><path d="M58 8L40 31"/>'],
    'truck' => ['Доставка', '<path class="b s" d="M4 16h34v30H4z"/><path class="a s" d="M10 30h14v8H10zM17 22h14v8H17z"/><path class="w s" d="M38 26h12l10 10v10H38z"/><path d="M48 26v10h12"/><circle class="w" cx="16" cy="48" r="6"/><circle class="w" cx="47" cy="48" r="6"/>'],
    'people' => ['Клиенты', '<path class="b s" d="M6 10h22v46H6z"/><path class="w s" d="M13 46h8v10h-8z"/><path d="M12 18h3M19 18h3M12 27h3M19 27h3M12 36h3M19 36h3"/><path class="a s" d="M34 56V46a12 12 0 0 1 24 0v10z"/><circle class="w" cx="46" cy="24" r="7"/>'],
    'chat' => ['Консультация', '<path class="a s" d="M26 22h32v26h-5v8l-9-8H26z"/><path class="b s" d="M6 8h38v26H22l-9 9v-9H6z"/><path d="M14 17h22M14 25h14"/>'],
    'calendar' => ['Сроки', '<path class="w s" d="M8 12h48v44H8z"/><path class="a s" d="M8 12h48v12H8z"/><path d="M20 7v10M44 7v10"/><path class="tick2" d="M23 40l7 7 13-14"/>'],
    'grow' => ['Развитие', '<path class="b s" d="M6 44h17v12H6zM23 32h17v24H23z"/><path class="a s" d="M40 20h17v36H40z"/><path d="M23 44h17M40 32h17M40 44h17M6 32l18-18M14 14h10v10"/>'],
    'card' => ['Оплата', '<path class="b s" d="M14 10h44v30H14z"/><path class="w s" d="M6 22h44v32H6z"/><path class="a s" d="M6 29h44v8H6z"/><path d="M13 46h11M38 46h5"/>'],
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
