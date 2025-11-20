export const getPaginationOptions = (query: any, defaultPageSize: number) => {
    const isAll = query.is_all === true || query.is_all === 'true';
    if (isAll) {
        return {
            take: undefined,
            skip: undefined,
            page: 1,
            pageSize: 9999999,
        };
    }

    const page = Math.max(parseInt(query.page, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(query.pageSize, 10) || defaultPageSize, 1), 100);

    return {
        take: pageSize,
        skip: (page - 1) * pageSize,
        page,
        pageSize,
    };
};