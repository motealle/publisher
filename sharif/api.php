<?php
declare(strict_types=1);
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function out($a,$status=200){http_response_code($status);echo json_encode($a,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);exit;}
function bad($s=403,$m='دسترسی معتبر نیست یا پیوند منقضی شده است.'){out(['error'=>$m],$s);}
set_exception_handler(function($e){bad(500,'خطای ذخیره‌سازی سرور. دوباره تلاش کنید.');});
function take($a,$keys){return array_intersect_key($a,array_flip(explode(' ',$keys)));}
function findId($items,$id){foreach($items as $i=>$a)if($id!==''&&($a['id']??null)===$id)return $i;bad(404,'پرونده پیدا نشد.');}
function clean($a,$keys){$r=take($a,$keys);foreach($r as $v)if(!is_string($v)||strlen($v)>16000)bad(422,'طول یا نوع داده معتبر نیست.');return $r;}
function persist(){
 global $db,$path;
 $json=json_encode($db,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
 if(strlen($json)>8000000)bad(413,'حجم اطلاعات بیش از حد است.');
 $tmp=$path.'.tmp';
 if(file_put_contents($tmp,$json)!==strlen($json)||!rename($tmp,$path))bad(500,'ذخیره انجام نشد.');
}
function attach(&$t){
 global $dir;
 if(!isset($_FILES['file']))return;
 $f=$_FILES['file'];$ext=strtolower(pathinfo($f['name'],PATHINFO_EXTENSION));
 if($f['error']!==UPLOAD_ERR_OK||$f['size']>20971520||!in_array($ext,['pdf','pptx'],true))bad(422,'محدودیت سرور، اندازه یا قالب فایل را بررسی کنید.');
 $sig=file_get_contents($f['tmp_name'],false,null,0,5);
 if($ext==='pdf'?$sig!=='%PDF-':!str_starts_with($sig,"PK\x03\x04"))bad(422,'قالب فایل سازگار نیست.');
 $name=bin2hex(random_bytes(20)).'.'.$ext;
 if(!move_uploaded_file($f['tmp_name'],$dir.'/'.$name))bad(500,'فایل ذخیره نشد.');
 $t['file']=$name;
}
if(($_SERVER['REQUEST_METHOD']??'')!=='POST')bad(405);
if(empty($_SERVER['HTTPS'])||$_SERVER['HTTPS']==='off'){
 if(PHP_SAPI!=='cli-server'||!in_array($_SERVER['REMOTE_ADDR'],['127.0.0.1','::1']))bad(403,'اتصال HTTPS لازم است.');
}
$x=json_decode($_POST['payload']??'',true);
if(!is_array($x))bad(400,'درخواست نامعتبر یا بیش از محدودیت بارگذاری هاست.');
$key=hash('sha256',(string)($x['secret']??''));$action=$x['action']??'';
$admin=hash_equals(getenv('SHARIF_MANAGER_SHA256')?:'c89364cc10614e386bd5a6798b164327044faec628d3f3512dcac8fc93a6ecb0',$key);
$root=realpath($_SERVER['DOCUMENT_ROOT']);if(!$root||$root==='/')bad(503);
umask(0077);
$dir=dirname($root).'/.sharif-'.substr(hash('sha256',$root),0,16);
if(is_link($dir)||(!is_dir($dir)&&!mkdir($dir,0700)&&!is_dir($dir)))bad(503,'مسیر ذخیره خصوصی در دسترس نیست.');
$lock=fopen($dir.'/lock','c');if(!$lock||!flock($lock,LOCK_EX))bad(503);
$path=$dir.'/state.json';
$db=is_file($path)?json_decode(file_get_contents($path),true,128,JSON_THROW_ON_ERROR):['events'=>[],'links'=>[],'rev'=>0];
$link=$db['links'][$key]??[];
if(!$admin&&($link['end']??0)<time())bad();
$role=$admin?'admin':$link['role'];
$rev=$db['rev'];
if($admin&&$action==='load')out(['role'=>'admin','rev'=>$rev,'events'=>$db['events']]);
if($action==='save'||$action==='reply'&&$role!=='public'){
 if(($x['rev']??-1)!==$rev)bad(409,'نسخه تازه‌تری وجود دارد. تغییرات را کپی کنید و صفحه را دوباره بارگیری کنید.');
}
if($admin&&$action==='save'){
 if(!is_array($x['events']??null)||!count($x['events'])||!array_is_list($x['events']))bad(422);
 $db['events']=$x['events'];
 if(isset($_FILES['file'])){
  $i=findId($db['events'],$x['event']);$j=findId($db['events'][$i]['talks'],$x['tid']);
  attach($db['events'][$i]['talks'][$j]);
 }
 $db['rev']++;persist();out(['rev'=>$db['rev'],'events'=>$db['events']]);
}
$id=$admin?($x['event']??''):$link['event'];
$i=findId($db['events'],$id);$a=&$db['events'][$i];
if($admin){
 $tid=$x['tid']??'';
 if($action==='download'){
  $t=$a['talks'][findId($a['talks'],$tid)];$file=$t['file']??'';
  if(!preg_match('/^[a-f0-9]{40}\.(pdf|pptx)$/D',$file)||!is_file($dir.'/'.$file))bad(404);
  header('Content-Type: application/octet-stream');header('Content-Disposition: attachment');header('X-Ext: '.pathinfo($file,PATHINFO_EXTENSION));readfile($dir.'/'.$file);exit;
 }
 if($action==='revoke'){$db['links']=array_filter($db['links'],fn($l)=>$l['event']!==$id);persist();out(['ok'=>true]);}
 if($action!=='invite'||!in_array($x['role'],['teacher','doctor','public','staff'],true))bad();
 if($x['role']==='teacher')findId($a['talks'],$tid);
 if($x['role']==='staff')findId($a['tasks'],$tid);
 $token=bin2hex(random_bytes(24));
 $db['links'][hash('sha256',$token)]=['event'=>$id,'role'=>$x['role'],'tid'=>$tid,'end'=>time()+2592000];
 persist();out(['token'=>$token]);
}
if(!in_array($action,['load','reply'],true))bad();
$bio='bio photo topic outline exercise slides reply';
if($role==='teacher')$t=&$a['talks'][findId($a['talks'],$link['tid'])];
if($role==='staff')$task=&$a['tasks'][findId($a['tasks'],$link['tid'])];
if($action==='reply'){
 $input=$x['event']??[];
 switch($role){
 case 'doctor':
  $why='ثبت نظر از پیوند دکتر';$changed=false;
  foreach($input['questions'] as $resp){
   $n=findId($a['questions'],$resp['id']);$q=&$a['questions'][$n];
   if(empty($resp['answer'])||(($q['answer']??'')===$resp['answer']&&($q['comment']??'')===($resp['comment']??'')))continue;
   $q=array_replace($q,clean($resp,'answer comment'),['source'=>'پیوند دکتر']);
   $why.=' · '.$q['name'].' '.$q['answer'];$changed=true;
  }
  if(!$changed)bad(422,'پاسخ جدیدی ثبت نشده است.');
  break;
 case 'teacher':
  $t=array_replace($t,clean($input['talk'],$bio));attach($t);
  $t['stage']='بازبینی علمی';for($z=0;$z<8;$z++)$t['c'.$z]=false;
  $why='به‌روزرسانی مدرس · '.$t['name'];break;
 case 'staff':
  $change=clean($input['task'],'report');
  $task['report']=$change['report']??'';$task['state']=2;
  $why='تحویل برای بازبینی · '.$task['name'];break;
 case 'public':
  $p=clean($input['registration']??[],'name contact needs');
  if(empty($p['name'])||empty($p['contact'])||strlen($p['contact'])>240||count($a['people'])>=2000)bad(422,'امکان ثبت نیست. نام و تماس را بررسی کنید.');
  foreach($a['people'] as $old)if($old['contact']===$p['contact']&&$old['status']!=='لغو')bad(409,'برای پیگیری درخواست با دفتر تماس بگیرید.');
  $a['people'][]=$p+['status'=>'درخواست'];$why='درخواست ثبت‌نام جدید';break;
 default:bad();
 }
 array_unshift($a['history'],['why'=>$why,'at'=>gmdate('Y-m-d H:i',time()+12600)]);
 $a['history']=array_slice($a['history'],0,200);
 $db['rev']++;persist();
}
$view=take($a,'type day org title venue');
if($role==='doctor')$view+=take($a,'questions issue goal aud price pricing cap');
if($role==='teacher')$view['talk']=take($t,'name deadline rehearsal feedback '.$bio);
if($role==='staff')$view['task']=take($task,'name due owner note report review');
if($role==='public'){
 $view+=take($a,'issue goal address aud pricing price certificate terms phone poster clip');
 $view['slots']=array_map(fn($s)=>take($s,'name start end owner room'),$a['slots']);
 $view['talks']=[];
 foreach($a['talks'] as $item)if(($item['select']??'')==='منتخب'&&in_array($item['stage']??'',['پذیرفت','سرفصل رسید','بازبینی علمی','تمرین شد','تست فنی','تأیید نهایی'],true))
 $view['talks'][]=take($item,'name topic bio select stage');
}
out(['role'=>$role,'rev'=>$db['rev'],'event'=>$view]);
