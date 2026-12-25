interface Props {
  locked: boolean;
  onBackup: () => Promise<void>;
  onRestore: () => Promise<void>;
}

export default function BackupControls({ locked, onBackup, onRestore }: Props) {
  return (
    <section className="backup-controls">
      <button
        className="secondary"
        disabled={locked}
        onClick={() => void onBackup()}
      >
        SQL 백업
      </button>

      <button
        className="secondary"
        disabled={locked}
        onClick={() => void onRestore()}
      >
        SQL 복원
      </button>
    </section>
  );
}
