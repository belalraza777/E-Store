// A simple table.
//   columns: [{ key, label, render?: (row) => something }]
//   rows:    the list to show
//   rowKey:  which field is unique per row ("_id" by default)
export default function DataTable({ columns, rows, rowKey = "_id", empty = "Nothing to show." }) {
    if (!rows || rows.length === 0) return <p className="empty">{empty}</p>;

    return (
        <div className="table-wrap">
            <table className="table">
                <thead>
                    <tr>
                        {columns.map((column) => (
                            <th key={column.key}>{column.label}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr key={row[rowKey]}>
                            {columns.map((column) => (
                                <td key={column.key}>
                                    {column.render ? column.render(row) : row[column.key]}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
