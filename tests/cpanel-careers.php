<?php
declare(strict_types=1);
use function AparCareers\{accept,database,deliver,retryDue,validate};

require_once __DIR__.'/../deploy/cpanel/careers/applications.php';
function check(bool $condition, string $message): void { if (!$condition) throw new RuntimeException($message); }

$root = sys_get_temp_dir().'/apar-careers-test-'.bin2hex(random_bytes(8));
$roles = array_column(json_decode(file_get_contents(__DIR__.'/../lib/careers.json'),true,16,JSON_THROW_ON_ERROR),'title','slug');
$fields = ['role'=>'video-editor','name'=>'Test Applicant','email'=>'applicant@example.test','portfolio'=>'https://example.test/reel','note'=>'I edited the final cut.'];
try {
    $db = database($root,__DIR__.'/../public');
    foreach ([['role'=>'unknown'],['email'=>"a@b.test\r\nCc: name@other.test"],['portfolio'=>'file:///wrong'],['website'=>'spam'],['name'=>['wrong']]] as $bad) {
        check(validate([...$fields,...$bad],$roles) === null,'Invalid input accepted');
    }
    $now = time()-720;
    [$status,$response] = accept($db,$fields,$roles,'127.0.0.1',$now);
    check($status === 201 && isset($response['reference']),'Failed to save');
    $ref = $response['reference'];
    $again = accept($db,$fields,$roles,'127.0.0.1',$now+1);
    check($again[1]['reference'] === $ref,'Retry duplicated the application');
    $mails = [];
    $capture = function($to,$subject,$body,$reply) use (&$mails): bool {
        $mails[] = compact('to','subject','body','reply');
        return count($mails)>1; // First receipt handoff fails, studio notification succeeds.
    };
    deliver($db,$ref,'studio@example.test',$capture,$now);
    deliver($db,$ref,'studio@example.test',$capture,$now+1);
    check(count($mails) === 2,'Lease allowed concurrent/early duplicate mail');
    retryDue($db,'studio@example.test',$capture,10);
    retryDue($db,'studio@example.test',$capture,10);
    check(count($mails) === 3 && $mails[2]['to'] === $fields['email'],'Pending receipt was not retried exactly once');
    check(str_contains($mails[2]['body'],$ref) && !str_contains($mails[2]['body'],$fields['portfolio']),'Receipt contains incorrect content');
    check($mails[1]['to'] === 'studio@example.test' && $mails[1]['reply'] === $fields['email'] && str_contains($mails[1]['body'],$fields['portfolio']),'Studio message incorrect');
    foreach ([1,2] as $i) check(accept($db,[...$fields,'note'=>"New sample $i"],$roles,'127.0.0.1',$now)[0] === 201,'Legitimate submission blocked');
    check(accept($db,[...$fields,'note'=>'Another'], $roles,'127.0.0.2',$now)[0] === 429,'Recipient limit missing');
    check((fileperms($root.'/applications.sqlite') & 0777) === 0600,'Records must be private');
    echo "Careers applications, validation, deduplication, receipt retry and studio notification passed.\n";
} finally {
    unset($db);
    foreach (glob($root.'/*') ?: [] as $file) unlink($file);
    if (is_dir($root)) rmdir($root);
}
