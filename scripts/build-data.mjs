import {spawnSync} from 'node:child_process';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
const candidates=process.env.RUMOR_PYTHON?[process.env.RUMOR_PYTHON]:['python3','python',`${homedir()}/opt/anaconda3/bin/python`,`${homedir()}/anaconda3/bin/python`];
const python=candidates.find(candidate=>spawnSync(candidate,['-c','import openpyxl'],{stdio:'ignore'}).status===0);
if(!python){console.error('需要安装 openpyxl：python3 -m pip install -r requirements.txt；也可通过 RUMOR_PYTHON 指定已有 Python 环境。');process.exit(1)}
const result=spawnSync(python,[fileURLToPath(new URL('./build_data.py',import.meta.url))],{stdio:'inherit'});
process.exit(result.status??1);
