<?php
declare(strict_types=1);
namespace AparCareers;

require_once __DIR__.'/applications.php';
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function submit(): array {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        header('Allow: POST');
        return [405,['error'=>'Use the careers application form.']];
    }
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '') {
        if (!in_array($origin, ['https://apar.agency','https://www.apar.agency','https://preview.apar.agency','https://apar-one-front.vercel.app'], true)) {
            return [403,['error'=>'Use the APAR careers page to apply.']];
        }
        header('Vary: Origin');
        header('Access-Control-Allow-Origin: '.$origin);
    }
    if (strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/x-www-form-urlencoded') {
        return [415,['error'=>'Unsupported application format.']];
    }
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > MAX_BODY) return [413,['error'=>'Application is too long.']];
    $raw = file_get_contents('php://input',false,null,0,MAX_BODY+1);
    if ($raw === false || strlen($raw) > MAX_BODY) return [413,['error'=>'Application is too long.']];
    parse_str($raw,$fields);
    $roles = json_decode(file_get_contents(__DIR__.'/roles.json'),true,16,JSON_THROW_ON_ERROR);
    $db = database(getenv('APAR_CAREERS_STORAGE_DIR') ?: '/home/fm44mg4nvhpo/apar-private/careers', $_SERVER['DOCUMENT_ROOT']);
    [$status,$result] = accept($db,$fields,$roles,$_SERVER['REMOTE_ADDR'] ?? 'unknown',time());
    if (isset($result['reference'])) {
        ignore_user_abort(true);
        try {
            $inbox = getenv('APAR_CAREERS_INBOX') ?: SENDER;
            deliver($db,$result['reference'],$inbox,__NAMESPACE__.'\relay',time());
            retryDue($db,$inbox,__NAMESPACE__.'\relay',1);
        } catch (\Throwable) { error_log('apar_careers_mail_queue_pending'); }
    }
    return [$status,$result];
}
try { [$status,$result] = submit(); }
catch (\Throwable) {
    error_log('apar_careers_handler_unavailable');
    $status = 503; $result = ['error'=>'We couldn’t confirm your application. Please try again with the same details.'];
}
http_response_code($status);
echo json_encode($result,JSON_THROW_ON_ERROR);
