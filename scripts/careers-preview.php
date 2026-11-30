<?php
// Invoked only by the Next development server. Capture both messages on local disk.
declare(strict_types=1);
namespace AparCareers;
if (PHP_SAPI !== 'cli') exit(1);
require_once __DIR__.'/../deploy/cpanel/careers/applications.php';
$roles = array_column(json_decode(file_get_contents(__DIR__.'/../lib/careers.json'),true,16,JSON_THROW_ON_ERROR),'title','slug');
$private = getenv('APAR_CAREERS_PREVIEW_DIR') ?: sys_get_temp_dir().'/apar-careers-preview-'.getmyuid();
$db = database($private,__DIR__.'/../public');
$raw = stream_get_contents(STDIN, MAX_BODY+1);
parse_str($raw,$fields);
[$status,$result] = accept($db,$fields,$roles,'localhost',time());
if (isset($result['reference'])) {
    $capture = static function($to,$subject,$body,$reply) use ($private,$result): bool {
        $kind = str_starts_with($subject, 'APAR application received') ? 'applicant' : 'studio';
        return file_put_contents($private.'/'.$result['reference'].'-'.$kind.'.json',
            json_encode(compact('to','subject','body','reply'),JSON_THROW_ON_ERROR|JSON_PRETTY_PRINT),LOCK_EX) !== false;
    };
    deliver($db,$result['reference'],SENDER,$capture,time());
}
echo json_encode([$status,$result],JSON_THROW_ON_ERROR);
