import type {
	DeclarativeRestApiSettings,
	IDataObject,
	IExecutePaginationFunctions,
	INodeExecutionData,
} from 'n8n-workflow';

/**
 * Returns the object that holds the `items` array of a collection response.
 * "Include Response Headers" nests the response under `body`.
 */
function getCollection(page: INodeExecutionData[]): IDataObject | undefined {
	const json = page[0]?.json;
	return [json, json?.body as IDataObject | undefined].find((c) => Array.isArray(c?.items));
}

/**
 * Pagination for "Return All" on the IONOS Cloud collection endpoints, which
 * take `limit` and `offset` and answer with `{ items: [...] }`.
 *
 * n8n's built-in offset pagination compares the number of n8n items per page
 * with the page size. A collection response is a single n8n item, so it always
 * stopped after the first page.
 *
 * The output stays one n8n item: the first response, with the `items` of all
 * pages.
 */
export function returnAllPagination(pageSize: number) {
	return async function (
		this: IExecutePaginationFunctions,
		requestOptions: DeclarativeRestApiSettings.ResultOptions,
	): Promise<INodeExecutionData[]> {
		const qs: IDataObject = { ...requestOptions.options.qs, limit: pageSize, offset: 0 };
		requestOptions.options.qs = qs;

		const result = await this.makeRoutingRequest(requestOptions);
		const collection = getCollection(result);
		if (!collection) {
			return result;
		}

		const items = collection.items as IDataObject[];
		let page = items;
		const allItems = [...items];
		while (page.length === pageSize) {
			qs.offset = (qs.offset as number) + pageSize;
			const next = getCollection(await this.makeRoutingRequest(requestOptions));
			const nextPage = (next?.items ?? []) as IDataObject[];
			// Some endpoints, such as /images and /k8s, do not document `offset`.
			// One that ignores it returns the same page again.
			if (nextPage.length > 0 && nextPage[0].id === page[0].id) {
				break;
			}
			allItems.push(...nextPage);
			page = nextPage;
		}
		collection.items = allItems;
		return result;
	};
}
