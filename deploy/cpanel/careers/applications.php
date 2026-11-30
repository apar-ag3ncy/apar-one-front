<?php
declare(strict_types=1);
namespace AparCareers;

use PDO;

const SENDER = 'info@apar.agency';
const MAX_BODY = 32768;

function validAddress(string $email): bool {
    return strlen($email) <= 254 && !preg_match('/[\x00-\x20\x7f,<>;"]/', $email)
        && (bool)filter_var($email, FILTER_VALIDATE_EMAIL);
}

function validate(array $fields, array $roles): ?array {
    $limits = ['role'=>80, 'name'=>400, 'email'=>254, 'portfolio'=>1500, 'note'=>8000];
    if (($fields['website'] ?? '') !== '' || array_diff(array_keys($fields), [...array_keys($limits),'website'])) return null;
    $clean = [];
    foreach ($limits as $key => $max) {
        $value = $fields[$key] ?? null;
        if (!is_string($value) || strlen($value) > $max || !preg_match('//u', $value)) return null;
        $clean[$key] = trim($value);
        if ($clean[$key] === '' || preg_match($key === 'note' ? '/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/' : '/[\x00-\x1f\x7f]/', $clean[$key])) return null;
    }
    $url = $clean['portfolio'];
    if (!isset($roles[$clean['role']]) || !validAddress($clean['email']) ||
        !filter_var($url, FILTER_VALIDATE_URL) || !in_array(parse_url($url, PHP_URL_SCHEME), ['https','http'], true) ||
        parse_url($url, PHP_URL_USER) !== null) return null;
    return $clean;
}

function database(string $directory, string $documentRoot): PDO {
    umask(0077);
    if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) throw new \RuntimeException('Private directory unavailable');
    $path = realpath($directory);
    $public = realpath($documentRoot);
    if (!$path || !$public || $path === $public || str_starts_with($path.'/', rtrim($public,'/').'/')) {
        throw new \RuntimeException('Private storage required');
    }
    $db = new PDO('sqlite:'.$path.'/applications.sqlite', null, null, [
        PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC, PDO::ATTR_TIMEOUT=>4
    ]);
    $db->exec('CREATE TABLE IF NOT EXISTS applications (
      reference TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, received INTEGER NOT NULL, ip_hash TEXT NOT NULL,
      role TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL COLLATE NOCASE, portfolio TEXT NOT NULL, note TEXT NOT NULL,
      studio_due INTEGER, applicant_due INTEGER
    ); CREATE INDEX IF NOT EXISTS careers_recent ON applications(received);
       CREATE INDEX IF NOT EXISTS careers_repeat ON applications(fingerprint, received)');
    return $db;
}

function accept(PDO $db, array $fields, array $roles, string $ip, int $now): array {
    $app = validate($fields, $roles);
    if (!$app) return [422, ['error'=>'Check your name, email, work sample URL and project note.']];
    $fingerprint = hash('sha256', json_encode([...$app, 'email'=>strtolower($app['email'])], JSON_THROW_ON_ERROR));
    $ipHash = hash('sha256', gmdate('Y-m-d', $now).'|'.$ip);
    $db->exec('BEGIN IMMEDIATE');
    try {
        $repeat = $db->prepare('SELECT reference FROM applications WHERE fingerprint=? AND received>? LIMIT 1');
        $repeat->execute([$fingerprint,$now-86400]);
        $reference = $repeat->fetchColumn();
        if (!$reference) {
            $count = $db->prepare('SELECT COUNT(*) AS total, SUM(ip_hash=?) AS network, SUM(email=? COLLATE NOCASE) AS recipient
                                   FROM applications WHERE received>?');
            $count->execute([$ipHash,$app['email'],$now-3600]);
            $limits = $count->fetch();
            if ($limits['network'] >= 8 || $limits['recipient'] >= 3 || $limits['total'] >= 100) {
                $db->exec('ROLLBACK');
                return [429,['error'=>'Too many applications in a short time. Please try again later.']];
            }
            $reference = 'AP-'.strtoupper(bin2hex(random_bytes(6)));
            $insert = $db->prepare('INSERT INTO applications
                (reference,fingerprint,received,ip_hash,role,name,email,portfolio,note,studio_due,applicant_due)
                VALUES (?,?,?,?,?,?,?,?,?,?,?)');
            $insert->execute([$reference,$fingerprint,$now,$ipHash,$roles[$app['role']],$app['name'],$app['email'],$app['portfolio'],$app['note'],$now,$now]);
        }
        $db->exec('COMMIT');
        return [201,['ok'=>true,'reference'=>$reference]];
    } catch (\Throwable $error) {
        $db->exec('ROLLBACK');
        throw $error;
    }
}

// Claim each recipient independently. A failed handoff stays due for the next retry.
function deliver(PDO $db, string $reference, string $inbox, callable $send, int $now): void {
    if (!validAddress($inbox)) throw new \RuntimeException('Invalid studio inbox');
    $query = $db->prepare('SELECT * FROM applications WHERE reference=?');
    $query->execute([$reference]);
    $a = $query->fetch();
    if (!$a) return;
    foreach (['applicant_due','studio_due'] as $column) {
        $lease = $now + 600;
        $claim = $db->prepare("UPDATE applications SET $column=? WHERE reference=? AND $column<=?");
        $claim->execute([$lease,$reference,$now]);
        if (!$claim->rowCount()) continue;
        $role = $a['role'];
        if ($column === 'applicant_due') {
            $to = $a['email'];
            $subject = "APAR application received - $role";
            $body = "Thank you for sharing your work with APAR.\n\nWe received your application for $role. Your reference is $reference. Our team will contact you at this address if there is a next step.\n\nAPAR Studio\nMumbai";
            $reply = $inbox;
        } else {
            $to = $inbox;
            $subject = "APAR application - $role ($reference)";
            $body = "Role: $role\nName: {$a['name']}\nEmail: {$a['email']}\nWork sample: {$a['portfolio']}\n\nContribution:\n{$a['note']}\n\nReference: $reference";
            $reply = $a['email'];
        }
        try {
            if (!$send($to,$subject,$body,$reply)) throw new \RuntimeException('Mail handoff failed');
            $done = $db->prepare("UPDATE applications SET $column=NULL WHERE reference=? AND $column=?");
            $done->execute([$reference,$lease]);
        } catch (\Throwable) { error_log("apar_careers_mail_pending $reference $column"); }
    }
}

function relay(string $to, string $subject, string $body, string $reply): bool {
    return mail($to,$subject,quoted_printable_encode(str_replace("\n","\r\n",str_replace("\r\n","\n",$body))),[
        'From'=>'APAR Studio <'.SENDER.'>', 'Reply-To'=>$reply, 'MIME-Version'=>'1.0', 'Content-Type'=>'text/plain; charset=UTF-8',
        'Content-Transfer-Encoding'=>'quoted-printable', 'Auto-Submitted'=>'auto-generated'
    ], '-f'.SENDER);
}

function retryDue(PDO $db, string $inbox, callable $send, int $limit): void {
    $pending = $db->prepare('SELECT reference FROM applications WHERE applicant_due<=? OR studio_due<=? ORDER BY received LIMIT ?');
    $pending->bindValue(1,time(),PDO::PARAM_INT);
    $pending->bindValue(2,time(),PDO::PARAM_INT);
    $pending->bindValue(3,$limit,PDO::PARAM_INT);
    $pending->execute();
    foreach ($pending->fetchAll(PDO::FETCH_COLUMN) as $reference) deliver($db,$reference,$inbox,$send,time());
}
