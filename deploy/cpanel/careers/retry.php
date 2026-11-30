<?php
declare(strict_types=1);
namespace AparCareers;
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__.'/applications.php';
$db = database(getenv('APAR_CAREERS_STORAGE_DIR') ?: '/home/fm44mg4nvhpo/apar-private/careers', dirname(__DIR__,2));
retryDue($db,getenv('APAR_CAREERS_INBOX') ?: SENDER,__NAMESPACE__.'\relay',30);
