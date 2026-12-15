<?php
// Серверный пересчёт заявки — цены считаем сами, не доверяя браузеру.
declare(strict_types=1);

function fmt_num(float $v, int $dec = 0): string
{
    return number_format($v, $dec, ',', ' ');
}

function calc_order(array $in): array
{
    $s = settings();
    $p = $s['pricing'];
    $colors = [];
    foreach (read_json('colors') as $c) $colors[$c['id']] = $c;
    $series = [];
    foreach ($s['series'] as $x) $series[$x['id']] = $x;
    $grads = [];
    foreach ($s['gradients'] as $g) $grads[$g['id']] = $g;

    $positions = [];
    foreach (array_slice((array)($in['positions'] ?? []), 0, 20) as $pos) {
        $c = $colors[(string)($pos['color'] ?? '')] ?? null;
        $area = round(max(0, min(100000, (float)($pos['area'] ?? 0))), 2);
        if (!$c || $area <= 0) continue;
        $g = array_values(array_filter(array_map(fn($id) => $grads[(string)$id] ?? null, (array)($pos['gradients'] ?? []))));
        $positions[] = ['color' => $c, 'area' => $area, 'gradients' => $g, 'series' => $series[$c['series']] ?? null];
    }
    $total = array_sum(array_column($positions, 'area'));
    $promo = !empty($p['use_promo']);
    $lines = [];
    $sum = 0; $sumRegular = 0;
    foreach ($positions as $pos) {
        $basis = ($p['tier_by'] ?? 'total') === 'total' ? $total : $pos['area'];
        $t = tier_price($basis, $promo);
        $extra = count($pos['gradients']) * (float)$p['gradient_surcharge'];
        $price = $t ? $t['price'] + $extra : null;
        $regular = $t ? $t['regular'] + $extra : null;
        $sheetArea = (float)($pos['series']['sheet_area'] ?? 0);
        $sheets = $sheetArea > 0 ? (int)ceil($pos['area'] / $sheetArea - 1e-9) : null;
        $cost = $price !== null ? round($price * $pos['area']) : null;
        $sum += $cost ?? 0;
        $sumRegular += $regular !== null ? round($regular * $pos['area']) : 0;
        $lines[] = [
            'code' => $pos['color']['code'],
            'name' => trim(($pos['color']['name'] ?? '')),
            'series' => $pos['series']['name'] ?? '',
            'area' => $pos['area'],
            'sheets' => $sheets,
            'gradients' => array_column($pos['gradients'], 'name'),
            'price' => $price,
            'cost' => $cost,
            'below_min' => $pos['area'] < (float)$p['min_m2'],
        ];
    }
    return ['lines' => $lines, 'total_area' => round($total, 2), 'sum' => $sum, 'sum_regular' => $sumRegular, 'promo' => $promo];
}

function lead_text(array $lead): string
{
    $o = [];
    $o[] = '🧱 Новая заявка с сайта №' . $lead['num'];
    $o[] = 'Имя: ' . ($lead['name'] ?: '—');
    $o[] = 'Телефон: ' . $lead['phone'];
    if ($lead['email']) $o[] = 'Почта: ' . $lead['email'];
    if ($lead['contact']) $o[] = 'Связаться: ' . $lead['contact'];
    if ($lead['comment']) $o[] = 'Комментарий: ' . $lead['comment'];
    $o[] = 'Форма: ' . $lead['source'];
    $d = $lead['house'] ?? null;
    if ($d) {
        $o[] = '';
        $o[] = 'Размеры дома: ' . implode(' × ', array_map(fn($k) => fmt_num((float)($d[$k] ?? 0), 2) . ' м', ['length', 'width', 'height']))
            . ' (Д×Ш×В)';
        if (!empty($d['gables'])) $o[] = 'Фронтоны: 2 шт., высота ' . fmt_num((float)$d['gable_h'], 2) . ' м';
        if (!empty($d['openings'])) {
            $wn = ['front' => 'Фасад', 'right' => 'Справа', 'back' => 'Сзади', 'left' => 'Слева'];
            $tn = ['window' => 'окно', 'door' => 'дверь', 'panoramic' => 'панорамное окно', 'gate' => 'ворота'];
            $o[] = 'Окна и двери (из 3D-конструктора):';
            foreach ($wn as $w => $name) {
                $list = array_filter($d['openings'], fn($x) => $x['wall'] === $w);
                if (!$list) continue;
                $o[] = '  ' . $name . ': ' . implode(', ', array_map(fn($x) => $tn[$x['type']] . ' ' . fmt_num($x['w'], 2) . '×' . fmt_num($x['h'], 2), $list));
            }
        } elseif (!empty($d['windows']) || !empty($d['doors'])) $o[] = 'Проёмы: окон ' . (int)$d['windows'] . ', дверей ' . (int)$d['doors'];
        if (isset($d['waste'])) $o[] = 'Запас на подрезку: ' . (int)$d['waste'] . '%';
    }
    $c = $lead['calc'];
    if ($c['lines']) {
        $o[] = '';
        $o[] = 'Расчёт' . ($c['promo'] ? ' (акционные цены)' : '') . ':';
        foreach ($c['lines'] as $i => $l) {
            $s = ($i + 1) . ') ' . $l['series'] . ' ' . $l['code'] . ($l['name'] ? ' «' . $l['name'] . '»' : '')
                . ' — ' . fmt_num($l['area'], 2) . ' м²';
            if ($l['sheets']) $s .= ' (' . $l['sheets'] . ' лист.)';
            if ($l['gradients']) $s .= ', градиент: ' . implode(', ', $l['gradients']);
            if ($l['price']) $s .= ', ' . fmt_num($l['price']) . ' ₽/м² = ' . fmt_num((float)$l['cost']) . ' ₽';
            if ($l['below_min']) $s .= ' ⚠ меньше минимального заказа';
            $o[] = $s;
        }
        $o[] = 'Итого: ' . fmt_num($c['total_area'], 2) . ' м², ' . fmt_num((float)$c['sum']) . ' ₽';
        if ($c['promo'] && $c['sum_regular'] > $c['sum']) $o[] = 'Без акции было бы: ' . fmt_num((float)$c['sum_regular']) . ' ₽';
    }
    $o[] = '';
    $o[] = date('d.m.Y H:i');
    return implode("\n", $o);
}
