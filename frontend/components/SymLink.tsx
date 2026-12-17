import { useDash } from './context';

/** ลิงก์สัญลักษณ์: คลิกแล้วเปิดหน้ารายตัว */
export default function SymLink({ sym, children, style }: { sym: string; children?: React.ReactNode; style?: React.CSSProperties }) {
  const { openDetail } = useDash();
  return (
    <a href={`#s=${encodeURIComponent(sym)}`} className="sym" style={style}
      onClick={(e) => { e.preventDefault(); openDetail(sym); }}>
      {children ?? sym}
    </a>
  );
}
