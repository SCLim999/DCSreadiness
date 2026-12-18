<?php
require "config.php";

requireRole(...ROLES);
echo json_encode(rubricForClient($MAX_SCORES));
?>
