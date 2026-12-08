import { useEffect, useState } from 'react';
import { loadWork } from 'virtual:calligraphy-directory';
import { workById } from './directory';
import { workSchema, type Work } from './schema';
import { WorkContent } from './WorkContent';

const loadedWorks = new Map<string, Work>();
const pendingWorks = new Map<string, Promise<Work>>();

function requestWork(id: string): Promise<Work> {
  const loaded = loadedWorks.get(id);
  if (loaded) return Promise.resolve(loaded);
  const pending = pendingWorks.get(id);
  if (pending) return pending;

  const entry = workById.get(id);
  if (!entry) return Promise.reject(new Error('Unknown work: ' + id));

  const request = loadWork(entry.shard, id).then(data => {
    const work = workSchema.parse(data);
    if (work.id !== id) throw new Error('Work does not match the requested ID');
    loadedWorks.set(id, work);
    return work;
  }).finally(() => pendingWorks.delete(id));

  pendingWorks.set(id, request);
  return request;
}

type Props = {
  id: string;
  framed?: boolean;
  showTitle?: boolean;
};

export default function WorkDetails(props: Props) {
  return <WorkDetailsLoader key={props.id} {...props} />;
}

function WorkDetailsLoader({ id, framed, showTitle }: Props) {
  const [work, setWork] = useState(() => loadedWorks.get(id));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void requestWork(id).then(
      result => { if (active) setWork(result); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [id, attempt]);

  if (work) return <WorkContent work={work} framed={framed} showTitle={showTitle} />;
  if (!failed) return <div className="poet-alias-note" role="status">正在载入作品资料…</div>;

  return (
    <div className="poet-alias-note">
      <span role="alert">作品资料载入失败。</span>
      <button className="retry-btn" onClick={() => {
        if (attempt > 0) {
          location.reload();
        } else {
          setFailed(false);
          setAttempt(1);
        }
      }}>{attempt > 0 ? '重新载入页面' : '重试'}</button>
    </div>
  );
}
