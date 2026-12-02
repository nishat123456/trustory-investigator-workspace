'use strict';
// Creates only the dedicated processing bucket. It leaves shared IAM and account settings intact.
const {execFileSync} = require('node:child_process');
const {configuration} = require('../aws-processing');
const config = configuration();
function aws(service, operation, args = []) {
  return execFileSync('aws', [service, operation, ...args, '--profile', config.profile, '--region', 'us-east-1', '--output', 'json', '--no-cli-pager'], {encoding:'utf8', stdio:['ignore','pipe','pipe']});
}
try {
  const identity = JSON.parse(aws('sts','get-caller-identity'));
  if (identity.Account !== config.account) throw new Error('Wrong AWS account.');
  try {aws('s3api','head-bucket',['--bucket',config.bucket,'--expected-bucket-owner',config.account]);}
  catch(error) {
    if (!String(error.stderr).includes('404')) throw error;
    aws('s3api','create-bucket',['--bucket',config.bucket]);
  }
  aws('s3api','put-public-access-block',['--bucket',config.bucket,'--public-access-block-configuration',JSON.stringify({BlockPublicAcls:true,IgnorePublicAcls:true,BlockPublicPolicy:true,RestrictPublicBuckets:true})]);
  aws('s3api','put-bucket-encryption',['--bucket',config.bucket,'--server-side-encryption-configuration',JSON.stringify({Rules:[{ApplyServerSideEncryptionByDefault:{SSEAlgorithm:'AES256'}}]})]);
  aws('s3api','put-bucket-lifecycle-configuration',['--bucket',config.bucket,'--lifecycle-configuration',JSON.stringify({Rules:[{ID:'expire-processing-files',Status:'Enabled',Filter:{Prefix:'jobs/'},Expiration:{Days:1},AbortIncompleteMultipartUpload:{DaysAfterInitiation:1}}]})]);
  console.log(`Configured private encrypted processing bucket ${config.bucket}. jobs/ objects expire after one day (AWS deletion is asynchronous).`);
} catch(error) {console.error('AWS setup failed. Renew SSO and verify permissions. ' + String(error.stderr || error.message));process.exitCode=1;}
