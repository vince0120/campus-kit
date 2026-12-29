"""Generate temporary event / metric files with upstream writers and test local readers.
Use Python 3.13, tensorboard==2.22.0 tensorboardX==2.6.5
mlflow-skinny==3.19.0 numpy==2.5.5. No account or tracking service needed.
"""
from pathlib import Path
import json, logging, math, os, shutil, subprocess, tempfile
os.environ.update(MLFLOW_DISABLE_TELEMETRY="true", MLFLOW_DISABLE_AGENT_HINT="1",
                  MLFLOW_ALLOW_FILE_STORE="true", COMET_MODE="DISABLED")
import numpy as np
from tensorboard.backend.event_processing import event_accumulator as ea
from tensorboard.compat.proto import event_pb2 as ev, summary_pb2 as su, types_pb2 as ty, tensor_pb2 as te
from tensorboard.summary.writer.event_file_writer import EventFileWriter
from tensorboard.util import tensor_util
from tensorboardX import SummaryWriter
from mlflow.store.tracking.file_store import FileStore
from mlflow.entities import Metric

def orphan(test, starts):
    case = test / ('purge-' + '-'.join(map(str, starts)))
    case.mkdir()
    for index, step in enumerate(starts):
        folder = test / (case.name + '-source-' + str(index))
        with SummaryWriter(logdir=str(folder), purge_step=step if index else None) as sw:
            # Leave a gap after a marker, sometimes log only one of the
            # tags on the new branch. Vary the validation cadence.
            for i in range(step+index, step+66-10*index, 2+index):
                sw.add_scalar('train/mse', 1./(i+1+index), i, 1700000000+i+1000*index)
                if index!=2 and i%3==0:
                    sw.add_scalar('val/top1', (i+4*index)/1000, i, 1700000000+i+1000*index+0.5)
        shutil.copyfile(next(folder.glob('events.out.tfevents.*')),case/f'events.out.tfevents.{1700000000+index}.study')
    def read(purge):
        board=ea.EventAccumulator(str(case),size_guidance={ea.SCALARS:0},purge_orphaned_data=purge).Reload()
        return sorted((tag,e.step,e.value,e.wall_time) for tag in board.Tags()['scalars'] for e in board.Scalars(tag))
    return dict(folder=case.name, before=read(False), after=read(True), starts=starts[1:])

def tensor(test):
    w=EventFileWriter(str(test))
    def push(i, tag, proto, plugin='scalars', kind=1):
        s=su.Summary.Value(tag=tag,tensor=proto)
        s.metadata.plugin_data.plugin_name=plugin
        s.metadata.data_class=kind
        event=ev.Event(step=i,wall_time=1700000711+i,summary=su.Summary(value=[s]))
        w.add_event(event)
    fields={ty.DT_FLOAT:'float_val',ty.DT_DOUBLE:'double_val',ty.DT_INT32:'int_val',
            ty.DT_INT64:'int64_val',ty.DT_UINT8:'int_val',ty.DT_INT8:'int_val',
            ty.DT_UINT16:'int_val',ty.DT_INT16:'int_val',ty.DT_BOOL:'bool_val',
            ty.DT_HALF:'half_val',ty.DT_BFLOAT16:'half_val',ty.DT_UINT32:'uint32_val',
            ty.DT_UINT64:'uint64_val'}
    examples=[(ty.DT_FLOAT,'f4',-0.00041),(ty.DT_DOUBLE,'f8',0.1),
              (ty.DT_INT32,'i4',-2147483648),(ty.DT_INT64,'i8',-70000000001),
              (ty.DT_INT8,'i1',-101),(ty.DT_INT16,'i2',-500),
              (ty.DT_UINT8,'u1',222),(ty.DT_UINT16,'u2',55555),
              (ty.DT_BOOL,'?',True),(ty.DT_HALF,'f2',-0.3204),(ty.DT_HALF,'f2',2**-23),
              (ty.DT_BFLOAT16,'f4',-3.625),
              (ty.DT_UINT32,'u4',3300000000),(ty.DT_UINT64,'u8',810000000010)]
    expected={}
    for i,(dtype,fmt,number) in enumerate(examples):
        value=np.asarray(number,dtype='<'+fmt)
        raw=value.tobytes()
        if dtype==ty.DT_BFLOAT16:
            raw=raw[2:]
        for name in ['packed','raw']:
            code=int.from_bytes(raw,'little') if dtype in [ty.DT_HALF,ty.DT_BFLOAT16] else number
            t=te.TensorProto(dtype=dtype)
            t.tensor_shape.SetInParent()
            if name=='raw':
                t.tensor_content=raw
            else:
                getattr(t,fields[dtype]).append(code)
            tag=ty.DataType.Name(dtype)+'-'+name+'-'+str(i)
            push(i, tag, t)
            expected[tag]=float(value)
    v=tensor_util.make_tensor_proto(np.asarray(0.5,dtype='f4'))
    push(100,'no-vector',tensor_util.make_tensor_proto(np.array([3],dtype='i4')))
    push(100,'no-other-plugin',v,'images')
    push(100,'no-text',tensor_util.make_tensor_proto('text'))
    push(100,'no-class',v,'',2)
    push(100,'no-missing',te.TensorProto(dtype=ty.DT_DOUBLE))
    push(100,'no-rounding',te.TensorProto(dtype=ty.DT_INT64,int64_val=[2**53+1]))
    w.close()
    board=ea.EventAccumulator(str(test),size_guidance={ea.TENSORS:0}).Reload()
    for tag in expected:
        proto=board.Tensors(tag)[0].tensor_proto
        if proto.dtype in (ty.DT_BFLOAT16,ty.DT_UINT32,ty.DT_UINT64):
            continue  # Not all TensorBoard wheels expose converters for these.
        assert expected[tag]==float(tensor_util.make_ndarray(proto)),tag
    return dict(file=next(test.glob('events.out.tfevents.*')).name,expected=expected)

def metrics(folder):
    store=FileStore(str(folder/'local-mlruns'))
    exp=store.create_experiment('student')
    run=store.create_run(exp,'demo',1700000000000,[],'course')
    ids=run.info.run_id
    for i in range(180):
        store.log_metric(ids,Metric('accuracy',(i+1)/200.,1700000000000+17*i,i//3))
    history=store.get_metric_history(ids,'accuracy')
    target=folder/'accuracy'
    shutil.copyfile(folder/'local-mlruns'/exp/ids/'metrics'/'accuracy',target)
    return sorted((m.step,m.value,m.timestamp/1000.) for m in history)

def generate(folder):
    logging.getLogger('tensorboard').setLevel(logging.ERROR)
    cases=[orphan(folder,starts) for starts in (
        [0,30],[0,0],[0,64],[0,90],[0,42,18],[0,35,51],[0,9,22,17],[0,63,80,111],[0,16,6,0])]
    tensors=tensor(folder)
    ml=metrics(folder)
    data=dict(cases=cases,tensor=tensors,mlflow=ml)
    (folder/'expected.json').write_text(json.dumps(data),encoding='utf8')
    print('Reference observations',sum(len(c['before']) for c in cases),sum(len(c['after']) for c in cases),
          len(tensors['expected']),len(ml),flush=True)

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as root:
        generate(Path(root))
        subprocess.run(['node',str(Path(__file__).with_suffix('.cjs')),root],check=True)
