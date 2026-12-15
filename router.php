<?php
// Только для локального запуска: php -S localhost:8080 router.php
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (preg_match('#^/(data|inc)(/|$)#', $path)) { http_response_code(403); exit('Forbidden'); }
if (preg_match('#^/uploads/.*\.php#i', $path)) { http_response_code(403); exit('Forbidden'); }
return false;
