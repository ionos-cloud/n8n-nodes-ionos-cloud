import type { IDataObject, IExecuteSingleFunctions, IHttpRequestOptions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

/**
 * preSend hook for `type: 'json'` fields that are sent as a body property.
 *
 * A JSON field holds JSON text unless an expression already produced an object
 * or array, and declarative routing copies that text into the body as a string.
 * The text is parsed here and not in a `value` expression because n8n discards
 * errors thrown in expressions, which would drop malformed JSON silently.
 *
 * An empty field is left out. `keywords` lists plain words the API accepts in
 * place of JSON; they are sent as they are.
 */
export function parseJsonBodyField(property: string, displayName: string, keywords: string[] = []) {
	return async function (
		this: IExecuteSingleFunctions,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		const body = requestOptions.body as IDataObject;
		const value = body[property];
		if (typeof value !== 'string') {
			return requestOptions;
		}

		const text = value.trim();
		if (text === '') {
			delete body[property];
		} else if (keywords.includes(text)) {
			body[property] = text;
		} else {
			try {
				body[property] = JSON.parse(text);
			} catch (error) {
				throw new NodeOperationError(this.getNode(), `'${displayName}' is not valid JSON`, {
					description: (error as Error).message,
					itemIndex: this.getItemIndex(),
				});
			}
		}
		return requestOptions;
	};
}
