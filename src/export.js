export function csv(rows) {
    const cols = ['kind', 'reference', 'amount_paise', 'commission_bps', 'status', 'entry_at', 'payer_name', 'remark'];
    const cell = x => {
        let s = String(x ?? '');
        if (/^[=+\-@\t\r\n]/.test(s))
            s = "'" + s;
        return '"' + s.replaceAll('"', '""') + '"';
    };
    const blob = new Blob([[cols.join(','), ...rows.map(r => cols.map(k => cell(r[k])).join(','))].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url;
    a.download = 'payment-records.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
