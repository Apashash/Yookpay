import type { DataTag, DefinedInitialDataOptions, DefinedUseQueryResult, QueryClient, QueryKey, UndefinedInitialDataOptions, UseMutationOptions, UseMutationResult, UseQueryOptions, UseQueryResult } from '@tanstack/react-query';
import type { ActionMessage, AdminMfaEnableBody, AdminMfaEnabledResponse, CsrfResponse, DashboardSummary, DeleteAdminUser200, DepositBody, ErrorResponse, FeeBreakdown, FeePreviewBody, GetAdminKycSubmissions200, GetAdminKycSubmissionsParams, GetAdminTransactionMinimums200, GetAdminUserDetail200, GetAdminUserOperatorFees200Item, GetCountryOperatorCatalog200, GetPublicPaymentLink200, GetTransactionMinimums200, GetTransactionsParams, HealthStatus, LoginBody, LoginResponse, PasswordResetCompleteBody, PasswordResetLinkResolveBody, PasswordResetLinkResolveResponse, PasswordResetRequestBody, PasswordResetVerifyBody, RegisterBody, SuccessResponse, Transaction, TransactionListResponse, TransactionResponse, TransferBody, UpdateAdminTransactionMinimumsBody, UpdateAdminUserOperatorFees200, UpdateAdminUserOperatorFeesBodyItem, User, VolumeDataPoint, Wallet, WithdrawBody } from './api.schemas.ts';
import { customFetch } from '../custom-fetch.ts';
import type { ErrorType, BodyType } from '../custom-fetch.ts';
type SecondParameter<T extends (...args: never) => unknown> = Parameters<T>[1];
export declare const getGetCountryOperatorCatalogUrl: () => string;
/**
 * @summary List database-backed countries and their operators
 */
export declare const getCountryOperatorCatalog: (options?: Parameters<typeof customFetch>[1]) => Promise<GetCountryOperatorCatalog200>;
export declare const getGetCountryOperatorCatalogQueryKey: () => readonly ["/api/services/country-operator-catalog"];
export declare const getGetCountryOperatorCatalogQueryOptions: <TData = Awaited<ReturnType<typeof getCountryOperatorCatalog>>, TError = ErrorType<void>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getCountryOperatorCatalog>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getCountryOperatorCatalog>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetCountryOperatorCatalogQueryResult = NonNullable<Awaited<ReturnType<typeof getCountryOperatorCatalog>>>;
export type GetCountryOperatorCatalogQueryError = ErrorType<void>;
/** @summary List database-backed countries and their operators */
export declare function useGetCountryOperatorCatalog<TData = Awaited<ReturnType<typeof getCountryOperatorCatalog>>, TError = ErrorType<void>>(options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getCountryOperatorCatalog>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getCountryOperatorCatalog>>, TError, Awaited<ReturnType<typeof getCountryOperatorCatalog>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary List database-backed countries and their operators */
export declare function useGetCountryOperatorCatalog<TData = Awaited<ReturnType<typeof getCountryOperatorCatalog>>, TError = ErrorType<void>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getCountryOperatorCatalog>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getCountryOperatorCatalog>>, TError, Awaited<ReturnType<typeof getCountryOperatorCatalog>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary List database-backed countries and their operators */
export declare function useGetCountryOperatorCatalog<TData = Awaited<ReturnType<typeof getCountryOperatorCatalog>>, TError = ErrorType<void>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getCountryOperatorCatalog>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getGetTransactionMinimumsUrl: () => string;
/**
 * @summary Get minimum deposit and withdrawal amounts by currency
 */
export declare const getTransactionMinimums: (options?: Parameters<typeof customFetch>[1]) => Promise<GetTransactionMinimums200>;
export declare const getGetTransactionMinimumsQueryKey: () => readonly ["/api/transactions/minimums"];
export declare const getGetTransactionMinimumsQueryOptions: <TData = Awaited<ReturnType<typeof getTransactionMinimums>>, TError = ErrorType<void>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTransactionMinimums>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getTransactionMinimums>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetTransactionMinimumsQueryResult = NonNullable<Awaited<ReturnType<typeof getTransactionMinimums>>>;
export type GetTransactionMinimumsQueryError = ErrorType<void>;
/** @summary Get minimum deposit and withdrawal amounts by currency */
export declare function useGetTransactionMinimums<TData = Awaited<ReturnType<typeof getTransactionMinimums>>, TError = ErrorType<void>>(options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTransactionMinimums>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getTransactionMinimums>>, TError, Awaited<ReturnType<typeof getTransactionMinimums>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get minimum deposit and withdrawal amounts by currency */
export declare function useGetTransactionMinimums<TData = Awaited<ReturnType<typeof getTransactionMinimums>>, TError = ErrorType<void>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTransactionMinimums>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getTransactionMinimums>>, TError, Awaited<ReturnType<typeof getTransactionMinimums>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get minimum deposit and withdrawal amounts by currency */
export declare function useGetTransactionMinimums<TData = Awaited<ReturnType<typeof getTransactionMinimums>>, TError = ErrorType<void>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTransactionMinimums>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getGetAdminTransactionMinimumsUrl: () => string;
/**
 * @summary List admin-configurable transaction minimums
 */
export declare const getAdminTransactionMinimums: (options?: Parameters<typeof customFetch>[1]) => Promise<GetAdminTransactionMinimums200>;
export declare const getGetAdminTransactionMinimumsQueryKey: () => readonly ["/api/admin/transaction-minimums"];
export declare const getGetAdminTransactionMinimumsQueryOptions: <TData = Awaited<ReturnType<typeof getAdminTransactionMinimums>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminTransactionMinimums>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getAdminTransactionMinimums>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetAdminTransactionMinimumsQueryResult = NonNullable<Awaited<ReturnType<typeof getAdminTransactionMinimums>>>;
export type GetAdminTransactionMinimumsQueryError = ErrorType<unknown>;
/** @summary List admin-configurable transaction minimums */
export declare function useGetAdminTransactionMinimums<TData = Awaited<ReturnType<typeof getAdminTransactionMinimums>>, TError = ErrorType<unknown>>(options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminTransactionMinimums>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getAdminTransactionMinimums>>, TError, Awaited<ReturnType<typeof getAdminTransactionMinimums>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary List admin-configurable transaction minimums */
export declare function useGetAdminTransactionMinimums<TData = Awaited<ReturnType<typeof getAdminTransactionMinimums>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminTransactionMinimums>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getAdminTransactionMinimums>>, TError, Awaited<ReturnType<typeof getAdminTransactionMinimums>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary List admin-configurable transaction minimums */
export declare function useGetAdminTransactionMinimums<TData = Awaited<ReturnType<typeof getAdminTransactionMinimums>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminTransactionMinimums>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getUpdateAdminTransactionMinimumsUrl: () => string;
/**
 * @summary Update deposit and withdrawal thresholds for a currency
 */
export declare const updateAdminTransactionMinimums: (updateAdminTransactionMinimumsBody: UpdateAdminTransactionMinimumsBody, options?: Parameters<typeof customFetch>[1]) => Promise<void>;
export declare const getUpdateAdminTransactionMinimumsMutationKey: () => readonly ["updateAdminTransactionMinimums"];
export declare const getUpdateAdminTransactionMinimumsMutationOptions: <TError = ErrorType<void>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof updateAdminTransactionMinimums>>, TError, UpdateAdminTransactionMinimumsMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof updateAdminTransactionMinimums>>, TError, UpdateAdminTransactionMinimumsMutationVariables, TContext>;
export type UpdateAdminTransactionMinimumsMutationResult = NonNullable<Awaited<ReturnType<typeof updateAdminTransactionMinimums>>>;
export type UpdateAdminTransactionMinimumsMutationBody = BodyType<UpdateAdminTransactionMinimumsBody>;
export type UpdateAdminTransactionMinimumsMutationError = ErrorType<void>;
export type UpdateAdminTransactionMinimumsMutationVariables = {
    data: BodyType<UpdateAdminTransactionMinimumsBody>;
};
/** @summary Update deposit and withdrawal thresholds for a currency */
export declare const useUpdateAdminTransactionMinimums: <TError = ErrorType<void>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof updateAdminTransactionMinimums>>, TError, UpdateAdminTransactionMinimumsMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof updateAdminTransactionMinimums>>, TError, UpdateAdminTransactionMinimumsMutationVariables, TContext>;
export declare const getGetPublicPaymentLinkUrl: (token: string) => string;
/**
 * @summary Get a public payment link and its database-backed country catalogue
 */
export declare const getPublicPaymentLink: (token: string, options?: Parameters<typeof customFetch>[1]) => Promise<GetPublicPaymentLink200>;
export declare const getGetPublicPaymentLinkQueryKey: (token: string) => readonly [`/api/payment-links/public/${string}`];
export declare const getGetPublicPaymentLinkQueryOptions: <TData = Awaited<ReturnType<typeof getPublicPaymentLink>>, TError = ErrorType<void>>(token: string, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getPublicPaymentLink>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getPublicPaymentLink>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetPublicPaymentLinkQueryResult = NonNullable<Awaited<ReturnType<typeof getPublicPaymentLink>>>;
export type GetPublicPaymentLinkQueryError = ErrorType<void>;
/** @summary Get a public payment link and its database-backed country catalogue */
export declare function useGetPublicPaymentLink<TData = Awaited<ReturnType<typeof getPublicPaymentLink>>, TError = ErrorType<void>>(token: string, options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getPublicPaymentLink>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getPublicPaymentLink>>, TError, Awaited<ReturnType<typeof getPublicPaymentLink>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get a public payment link and its database-backed country catalogue */
export declare function useGetPublicPaymentLink<TData = Awaited<ReturnType<typeof getPublicPaymentLink>>, TError = ErrorType<void>>(token: string, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getPublicPaymentLink>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getPublicPaymentLink>>, TError, Awaited<ReturnType<typeof getPublicPaymentLink>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get a public payment link and its database-backed country catalogue */
export declare function useGetPublicPaymentLink<TData = Awaited<ReturnType<typeof getPublicPaymentLink>>, TError = ErrorType<void>>(token: string, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getPublicPaymentLink>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getGetAdminUserOperatorFeesUrl: (id: number) => string;
/**
 * Administrator only. Personal deposit and withdrawal margins are optional; a null override uses the corresponding global margin.
 * @summary Get operator fee overrides for one user
 */
export declare const getAdminUserOperatorFees: (id: number, options?: Parameters<typeof customFetch>[1]) => Promise<GetAdminUserOperatorFees200Item[]>;
export declare const getGetAdminUserOperatorFeesQueryKey: (id: number) => readonly [`/api/admin/users/${number}/operator-fees`];
export declare const getGetAdminUserOperatorFeesQueryOptions: <TData = Awaited<ReturnType<typeof getAdminUserOperatorFees>>, TError = ErrorType<void>>(id: number, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminUserOperatorFees>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getAdminUserOperatorFees>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetAdminUserOperatorFeesQueryResult = NonNullable<Awaited<ReturnType<typeof getAdminUserOperatorFees>>>;
export type GetAdminUserOperatorFeesQueryError = ErrorType<void>;
/**
 * Administrator only. Personal deposit and withdrawal margins are optional; a null override uses the corresponding global margin.
 * @summary Get operator fee overrides for one user
 */
export declare function useGetAdminUserOperatorFees<TData = Awaited<ReturnType<typeof getAdminUserOperatorFees>>, TError = ErrorType<void>>(id: number, options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminUserOperatorFees>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getAdminUserOperatorFees>>, TError, Awaited<ReturnType<typeof getAdminUserOperatorFees>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/**
 * Administrator only. Personal deposit and withdrawal margins are optional; a null override uses the corresponding global margin.
 * @summary Get operator fee overrides for one user
 */
export declare function useGetAdminUserOperatorFees<TData = Awaited<ReturnType<typeof getAdminUserOperatorFees>>, TError = ErrorType<void>>(id: number, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminUserOperatorFees>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getAdminUserOperatorFees>>, TError, Awaited<ReturnType<typeof getAdminUserOperatorFees>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/**
 * Administrator only. Personal deposit and withdrawal margins are optional; a null override uses the corresponding global margin.
 * @summary Get operator fee overrides for one user
 */
export declare function useGetAdminUserOperatorFees<TData = Awaited<ReturnType<typeof getAdminUserOperatorFees>>, TError = ErrorType<void>>(id: number, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminUserOperatorFees>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getUpdateAdminUserOperatorFeesUrl: (id: number) => string;
/**
 * Administrator only. Send a null margin to use the global margin for that operation. Provider overrides are stored separately.
 * @summary Save operator fee overrides for one user
 */
export declare const updateAdminUserOperatorFees: (id: number, updateAdminUserOperatorFeesBodyItem: UpdateAdminUserOperatorFeesBodyItem[], options?: Parameters<typeof customFetch>[1]) => Promise<UpdateAdminUserOperatorFees200>;
export declare const getUpdateAdminUserOperatorFeesMutationKey: () => readonly ["updateAdminUserOperatorFees"];
export declare const getUpdateAdminUserOperatorFeesMutationOptions: <TError = ErrorType<void>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof updateAdminUserOperatorFees>>, TError, UpdateAdminUserOperatorFeesMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof updateAdminUserOperatorFees>>, TError, UpdateAdminUserOperatorFeesMutationVariables, TContext>;
export type UpdateAdminUserOperatorFeesMutationResult = NonNullable<Awaited<ReturnType<typeof updateAdminUserOperatorFees>>>;
export type UpdateAdminUserOperatorFeesMutationBody = BodyType<UpdateAdminUserOperatorFeesBodyItem[]>;
export type UpdateAdminUserOperatorFeesMutationError = ErrorType<void>;
export type UpdateAdminUserOperatorFeesMutationVariables = {
    id: number;
    data: BodyType<UpdateAdminUserOperatorFeesBodyItem[]>;
};
/**
* Administrator only. Send a null margin to use the global margin for that operation. Provider overrides are stored separately.
* @summary Save operator fee overrides for one user
*/
export declare const useUpdateAdminUserOperatorFees: <TError = ErrorType<void>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof updateAdminUserOperatorFees>>, TError, UpdateAdminUserOperatorFeesMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof updateAdminUserOperatorFees>>, TError, UpdateAdminUserOperatorFeesMutationVariables, TContext>;
export declare const getGetAdminUserDetailUrl: (id: number) => string;
/**
 * Administrator only. The account details remain available if the live provider fee catalog cannot be verified; in that case feeCatalogAvailable is false and the fee table may be empty.
 * @summary Get one user's administrative details
 */
export declare const getAdminUserDetail: (id: number, options?: Parameters<typeof customFetch>[1]) => Promise<GetAdminUserDetail200>;
export declare const getGetAdminUserDetailQueryKey: (id: number) => readonly [`/api/admin/users/${number}`];
export declare const getGetAdminUserDetailQueryOptions: <TData = Awaited<ReturnType<typeof getAdminUserDetail>>, TError = ErrorType<void>>(id: number, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminUserDetail>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getAdminUserDetail>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetAdminUserDetailQueryResult = NonNullable<Awaited<ReturnType<typeof getAdminUserDetail>>>;
export type GetAdminUserDetailQueryError = ErrorType<void>;
/**
 * Administrator only. The account details remain available if the live provider fee catalog cannot be verified; in that case feeCatalogAvailable is false and the fee table may be empty.
 * @summary Get one user's administrative details
 */
export declare function useGetAdminUserDetail<TData = Awaited<ReturnType<typeof getAdminUserDetail>>, TError = ErrorType<void>>(id: number, options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminUserDetail>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getAdminUserDetail>>, TError, Awaited<ReturnType<typeof getAdminUserDetail>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/**
 * Administrator only. The account details remain available if the live provider fee catalog cannot be verified; in that case feeCatalogAvailable is false and the fee table may be empty.
 * @summary Get one user's administrative details
 */
export declare function useGetAdminUserDetail<TData = Awaited<ReturnType<typeof getAdminUserDetail>>, TError = ErrorType<void>>(id: number, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminUserDetail>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getAdminUserDetail>>, TError, Awaited<ReturnType<typeof getAdminUserDetail>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/**
 * Administrator only. The account details remain available if the live provider fee catalog cannot be verified; in that case feeCatalogAvailable is false and the fee table may be empty.
 * @summary Get one user's administrative details
 */
export declare function useGetAdminUserDetail<TData = Awaited<ReturnType<typeof getAdminUserDetail>>, TError = ErrorType<void>>(id: number, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminUserDetail>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getDeleteAdminUserUrl: (id: number) => string;
/**
 * Administrator only. Self-deletion and deletion of administrator accounts are forbidden. Pending transactions block deletion.
 * @summary Permanently delete a user and associated data
 */
export declare const deleteAdminUser: (id: number, options?: Parameters<typeof customFetch>[1]) => Promise<DeleteAdminUser200>;
export declare const getDeleteAdminUserMutationKey: () => readonly ["deleteAdminUser"];
export declare const getDeleteAdminUserMutationOptions: <TError = ErrorType<void>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof deleteAdminUser>>, TError, DeleteAdminUserMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof deleteAdminUser>>, TError, DeleteAdminUserMutationVariables, TContext>;
export type DeleteAdminUserMutationResult = NonNullable<Awaited<ReturnType<typeof deleteAdminUser>>>;
export type DeleteAdminUserMutationError = ErrorType<void>;
export type DeleteAdminUserMutationVariables = {
    id: number;
};
/**
* Administrator only. Self-deletion and deletion of administrator accounts are forbidden. Pending transactions block deletion.
* @summary Permanently delete a user and associated data
*/
export declare const useDeleteAdminUser: <TError = ErrorType<void>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof deleteAdminUser>>, TError, DeleteAdminUserMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof deleteAdminUser>>, TError, DeleteAdminUserMutationVariables, TContext>;
export declare const getGetAdminKycSubmissionsUrl: (params?: GetAdminKycSubmissionsParams) => string;
/**
 * @summary List KYC and KYB submissions, optionally for one user
 */
export declare const getAdminKycSubmissions: (params?: GetAdminKycSubmissionsParams, options?: Parameters<typeof customFetch>[1]) => Promise<GetAdminKycSubmissions200>;
export declare const getGetAdminKycSubmissionsQueryKey: (params?: GetAdminKycSubmissionsParams) => readonly ["/api/admin/kyc", ...GetAdminKycSubmissionsParams[]];
export declare const getGetAdminKycSubmissionsQueryOptions: <TData = Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError = ErrorType<void>>(params?: GetAdminKycSubmissionsParams, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetAdminKycSubmissionsQueryResult = NonNullable<Awaited<ReturnType<typeof getAdminKycSubmissions>>>;
export type GetAdminKycSubmissionsQueryError = ErrorType<void>;
/** @summary List KYC and KYB submissions, optionally for one user */
export declare function useGetAdminKycSubmissions<TData = Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError = ErrorType<void>>(params: undefined | GetAdminKycSubmissionsParams, options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError, Awaited<ReturnType<typeof getAdminKycSubmissions>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary List KYC and KYB submissions, optionally for one user */
export declare function useGetAdminKycSubmissions<TData = Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError = ErrorType<void>>(params?: GetAdminKycSubmissionsParams, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError, Awaited<ReturnType<typeof getAdminKycSubmissions>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary List KYC and KYB submissions, optionally for one user */
export declare function useGetAdminKycSubmissions<TData = Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError = ErrorType<void>>(params?: GetAdminKycSubmissionsParams, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getHealthCheckUrl: () => string;
/**
 * @summary Health check
 */
export declare const healthCheck: (options?: Parameters<typeof customFetch>[1]) => Promise<HealthStatus>;
export declare const getHealthCheckQueryKey: () => readonly ["/api/healthz"];
export declare const getHealthCheckQueryOptions: <TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type HealthCheckQueryResult = NonNullable<Awaited<ReturnType<typeof healthCheck>>>;
export type HealthCheckQueryError = ErrorType<unknown>;
/** @summary Health check */
export declare function useHealthCheck<TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof healthCheck>>, TError, Awaited<ReturnType<typeof healthCheck>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Health check */
export declare function useHealthCheck<TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof healthCheck>>, TError, Awaited<ReturnType<typeof healthCheck>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Health check */
export declare function useHealthCheck<TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getGetCsrfTokenUrl: () => string;
/**
 * @summary Issue a CSRF token and cookie
 */
export declare const getCsrfToken: (options?: Parameters<typeof customFetch>[1]) => Promise<CsrfResponse>;
export declare const getGetCsrfTokenQueryKey: () => readonly ["/api/auth/csrf"];
export declare const getGetCsrfTokenQueryOptions: <TData = Awaited<ReturnType<typeof getCsrfToken>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getCsrfToken>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getCsrfToken>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetCsrfTokenQueryResult = NonNullable<Awaited<ReturnType<typeof getCsrfToken>>>;
export type GetCsrfTokenQueryError = ErrorType<unknown>;
/** @summary Issue a CSRF token and cookie */
export declare function useGetCsrfToken<TData = Awaited<ReturnType<typeof getCsrfToken>>, TError = ErrorType<unknown>>(options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getCsrfToken>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getCsrfToken>>, TError, Awaited<ReturnType<typeof getCsrfToken>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Issue a CSRF token and cookie */
export declare function useGetCsrfToken<TData = Awaited<ReturnType<typeof getCsrfToken>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getCsrfToken>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getCsrfToken>>, TError, Awaited<ReturnType<typeof getCsrfToken>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Issue a CSRF token and cookie */
export declare function useGetCsrfToken<TData = Awaited<ReturnType<typeof getCsrfToken>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getCsrfToken>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getRegisterUrl: () => string;
/**
 * @summary Register a new user
 */
export declare const register: (registerBody: RegisterBody, options?: Parameters<typeof customFetch>[1]) => Promise<ActionMessage>;
export declare const getRegisterMutationKey: () => readonly ["register"];
export declare const getRegisterMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof register>>, TError, RegisterMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof register>>, TError, RegisterMutationVariables, TContext>;
export type RegisterMutationResult = NonNullable<Awaited<ReturnType<typeof register>>>;
export type RegisterMutationBody = BodyType<RegisterBody>;
export type RegisterMutationError = ErrorType<ErrorResponse>;
export type RegisterMutationVariables = {
    data: BodyType<RegisterBody>;
};
/** @summary Register a new user */
export declare const useRegister: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof register>>, TError, RegisterMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof register>>, TError, RegisterMutationVariables, TContext>;
export declare const getLoginUrl: () => string;
/**
 * @summary Login
 */
export declare const login: (loginBody: LoginBody, options?: Parameters<typeof customFetch>[1]) => Promise<LoginResponse>;
export declare const getLoginMutationKey: () => readonly ["login"];
export declare const getLoginMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof login>>, TError, LoginMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof login>>, TError, LoginMutationVariables, TContext>;
export type LoginMutationResult = NonNullable<Awaited<ReturnType<typeof login>>>;
export type LoginMutationBody = BodyType<LoginBody>;
export type LoginMutationError = ErrorType<ErrorResponse>;
export type LoginMutationVariables = {
    data: BodyType<LoginBody>;
};
/** @summary Login */
export declare const useLogin: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof login>>, TError, LoginMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof login>>, TError, LoginMutationVariables, TContext>;
export declare const getRequestPasswordResetUrl: () => string;
/**
 * @summary Request a single-use six-digit password reset code and autofill link
 */
export declare const requestPasswordReset: (passwordResetRequestBody: PasswordResetRequestBody, options?: Parameters<typeof customFetch>[1]) => Promise<ActionMessage>;
export declare const getRequestPasswordResetMutationKey: () => readonly ["requestPasswordReset"];
export declare const getRequestPasswordResetMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof requestPasswordReset>>, TError, RequestPasswordResetMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof requestPasswordReset>>, TError, RequestPasswordResetMutationVariables, TContext>;
export type RequestPasswordResetMutationResult = NonNullable<Awaited<ReturnType<typeof requestPasswordReset>>>;
export type RequestPasswordResetMutationBody = BodyType<PasswordResetRequestBody>;
export type RequestPasswordResetMutationError = ErrorType<ErrorResponse>;
export type RequestPasswordResetMutationVariables = {
    data: BodyType<PasswordResetRequestBody>;
};
/** @summary Request a single-use six-digit password reset code and autofill link */
export declare const useRequestPasswordReset: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof requestPasswordReset>>, TError, RequestPasswordResetMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof requestPasswordReset>>, TError, RequestPasswordResetMutationVariables, TContext>;
export declare const getVerifyPasswordResetCodeUrl: () => string;
/**
 * @summary Verify a six-digit reset code before choosing a new password
 */
export declare const verifyPasswordResetCode: (passwordResetVerifyBody: PasswordResetVerifyBody, options?: Parameters<typeof customFetch>[1]) => Promise<SuccessResponse>;
export declare const getVerifyPasswordResetCodeMutationKey: () => readonly ["verifyPasswordResetCode"];
export declare const getVerifyPasswordResetCodeMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof verifyPasswordResetCode>>, TError, VerifyPasswordResetCodeMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof verifyPasswordResetCode>>, TError, VerifyPasswordResetCodeMutationVariables, TContext>;
export type VerifyPasswordResetCodeMutationResult = NonNullable<Awaited<ReturnType<typeof verifyPasswordResetCode>>>;
export type VerifyPasswordResetCodeMutationBody = BodyType<PasswordResetVerifyBody>;
export type VerifyPasswordResetCodeMutationError = ErrorType<ErrorResponse>;
export type VerifyPasswordResetCodeMutationVariables = {
    data: BodyType<PasswordResetVerifyBody>;
};
/** @summary Verify a six-digit reset code before choosing a new password */
export declare const useVerifyPasswordResetCode: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof verifyPasswordResetCode>>, TError, VerifyPasswordResetCodeMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof verifyPasswordResetCode>>, TError, VerifyPasswordResetCodeMutationVariables, TContext>;
export declare const getResolvePasswordResetLinkUrl: () => string;
/**
 * @summary Resolve the email address for a temporary password reset link
 */
export declare const resolvePasswordResetLink: (passwordResetLinkResolveBody: PasswordResetLinkResolveBody, options?: Parameters<typeof customFetch>[1]) => Promise<PasswordResetLinkResolveResponse>;
export declare const getResolvePasswordResetLinkMutationKey: () => readonly ["resolvePasswordResetLink"];
export declare const getResolvePasswordResetLinkMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof resolvePasswordResetLink>>, TError, ResolvePasswordResetLinkMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof resolvePasswordResetLink>>, TError, ResolvePasswordResetLinkMutationVariables, TContext>;
export type ResolvePasswordResetLinkMutationResult = NonNullable<Awaited<ReturnType<typeof resolvePasswordResetLink>>>;
export type ResolvePasswordResetLinkMutationBody = BodyType<PasswordResetLinkResolveBody>;
export type ResolvePasswordResetLinkMutationError = ErrorType<ErrorResponse>;
export type ResolvePasswordResetLinkMutationVariables = {
    data: BodyType<PasswordResetLinkResolveBody>;
};
/** @summary Resolve the email address for a temporary password reset link */
export declare const useResolvePasswordResetLink: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof resolvePasswordResetLink>>, TError, ResolvePasswordResetLinkMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof resolvePasswordResetLink>>, TError, ResolvePasswordResetLinkMutationVariables, TContext>;
export declare const getCompletePasswordResetUrl: () => string;
/**
 * @summary Set a new password using a six-digit reset code or a legacy reset token
 */
export declare const completePasswordReset: (passwordResetCompleteBody: PasswordResetCompleteBody, options?: Parameters<typeof customFetch>[1]) => Promise<SuccessResponse>;
export declare const getCompletePasswordResetMutationKey: () => readonly ["completePasswordReset"];
export declare const getCompletePasswordResetMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof completePasswordReset>>, TError, CompletePasswordResetMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof completePasswordReset>>, TError, CompletePasswordResetMutationVariables, TContext>;
export type CompletePasswordResetMutationResult = NonNullable<Awaited<ReturnType<typeof completePasswordReset>>>;
export type CompletePasswordResetMutationBody = BodyType<PasswordResetCompleteBody>;
export type CompletePasswordResetMutationError = ErrorType<ErrorResponse>;
export type CompletePasswordResetMutationVariables = {
    data: BodyType<PasswordResetCompleteBody>;
};
/** @summary Set a new password using a six-digit reset code or a legacy reset token */
export declare const useCompletePasswordReset: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof completePasswordReset>>, TError, CompletePasswordResetMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof completePasswordReset>>, TError, CompletePasswordResetMutationVariables, TContext>;
export declare const getEnableAdminMfaUrl: () => string;
/**
 * @summary Enable administrator authenticator verification
 */
export declare const enableAdminMfa: (adminMfaEnableBody: AdminMfaEnableBody, options?: Parameters<typeof customFetch>[1]) => Promise<AdminMfaEnabledResponse>;
export declare const getEnableAdminMfaMutationKey: () => readonly ["enableAdminMfa"];
export declare const getEnableAdminMfaMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof enableAdminMfa>>, TError, EnableAdminMfaMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof enableAdminMfa>>, TError, EnableAdminMfaMutationVariables, TContext>;
export type EnableAdminMfaMutationResult = NonNullable<Awaited<ReturnType<typeof enableAdminMfa>>>;
export type EnableAdminMfaMutationBody = BodyType<AdminMfaEnableBody>;
export type EnableAdminMfaMutationError = ErrorType<ErrorResponse>;
export type EnableAdminMfaMutationVariables = {
    data: BodyType<AdminMfaEnableBody>;
};
/** @summary Enable administrator authenticator verification */
export declare const useEnableAdminMfa: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof enableAdminMfa>>, TError, EnableAdminMfaMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof enableAdminMfa>>, TError, EnableAdminMfaMutationVariables, TContext>;
export declare const getMigrateSessionUrl: () => string;
/**
 * @summary Reject an untracked session and require sign-in
 */
export declare const migrateSession: (options?: Parameters<typeof customFetch>[1]) => Promise<unknown>;
export declare const getMigrateSessionMutationKey: () => readonly ["migrateSession"];
export declare const getMigrateSessionMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof migrateSession>>, TError, void, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof migrateSession>>, TError, void, TContext>;
export type MigrateSessionMutationResult = NonNullable<Awaited<ReturnType<typeof migrateSession>>>;
export type MigrateSessionMutationError = ErrorType<ErrorResponse>;
/** @summary Reject an untracked session and require sign-in */
export declare const useMigrateSession: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof migrateSession>>, TError, void, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof migrateSession>>, TError, void, TContext>;
export declare const getLogoutUrl: () => string;
/**
 * @summary Revoke the current server-side session and clear its cookie
 */
export declare const logout: (options?: Parameters<typeof customFetch>[1]) => Promise<SuccessResponse>;
export declare const getLogoutMutationKey: () => readonly ["logout"];
export declare const getLogoutMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof logout>>, TError, void, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof logout>>, TError, void, TContext>;
export type LogoutMutationResult = NonNullable<Awaited<ReturnType<typeof logout>>>;
export type LogoutMutationError = ErrorType<ErrorResponse>;
/** @summary Revoke the current server-side session and clear its cookie */
export declare const useLogout: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof logout>>, TError, void, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof logout>>, TError, void, TContext>;
export declare const getGetMeUrl: () => string;
/**
 * @summary Get current user
 */
export declare const getMe: (options?: Parameters<typeof customFetch>[1]) => Promise<User>;
export declare const getGetMeQueryKey: () => readonly ["/api/auth/me"];
export declare const getGetMeQueryOptions: <TData = Awaited<ReturnType<typeof getMe>>, TError = ErrorType<ErrorResponse>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getMe>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getMe>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetMeQueryResult = NonNullable<Awaited<ReturnType<typeof getMe>>>;
export type GetMeQueryError = ErrorType<ErrorResponse>;
/** @summary Get current user */
export declare function useGetMe<TData = Awaited<ReturnType<typeof getMe>>, TError = ErrorType<ErrorResponse>>(options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getMe>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getMe>>, TError, Awaited<ReturnType<typeof getMe>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get current user */
export declare function useGetMe<TData = Awaited<ReturnType<typeof getMe>>, TError = ErrorType<ErrorResponse>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getMe>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getMe>>, TError, Awaited<ReturnType<typeof getMe>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get current user */
export declare function useGetMe<TData = Awaited<ReturnType<typeof getMe>>, TError = ErrorType<ErrorResponse>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getMe>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getGetWalletsUrl: () => string;
/**
 * @summary Get all wallets for current user
 */
export declare const getWallets: (options?: Parameters<typeof customFetch>[1]) => Promise<Wallet[]>;
export declare const getGetWalletsQueryKey: () => readonly ["/api/wallets"];
export declare const getGetWalletsQueryOptions: <TData = Awaited<ReturnType<typeof getWallets>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getWallets>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getWallets>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetWalletsQueryResult = NonNullable<Awaited<ReturnType<typeof getWallets>>>;
export type GetWalletsQueryError = ErrorType<unknown>;
/** @summary Get all wallets for current user */
export declare function useGetWallets<TData = Awaited<ReturnType<typeof getWallets>>, TError = ErrorType<unknown>>(options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getWallets>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getWallets>>, TError, Awaited<ReturnType<typeof getWallets>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get all wallets for current user */
export declare function useGetWallets<TData = Awaited<ReturnType<typeof getWallets>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getWallets>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getWallets>>, TError, Awaited<ReturnType<typeof getWallets>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get all wallets for current user */
export declare function useGetWallets<TData = Awaited<ReturnType<typeof getWallets>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getWallets>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getGetTransactionsUrl: (params?: GetTransactionsParams) => string;
/**
 * @summary Get transaction history
 */
export declare const getTransactions: (params?: GetTransactionsParams, options?: Parameters<typeof customFetch>[1]) => Promise<TransactionListResponse>;
export declare const getGetTransactionsQueryKey: (params?: GetTransactionsParams) => readonly ["/api/transactions", ...GetTransactionsParams[]];
export declare const getGetTransactionsQueryOptions: <TData = Awaited<ReturnType<typeof getTransactions>>, TError = ErrorType<unknown>>(params?: GetTransactionsParams, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTransactions>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getTransactions>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetTransactionsQueryResult = NonNullable<Awaited<ReturnType<typeof getTransactions>>>;
export type GetTransactionsQueryError = ErrorType<unknown>;
/** @summary Get transaction history */
export declare function useGetTransactions<TData = Awaited<ReturnType<typeof getTransactions>>, TError = ErrorType<unknown>>(params: undefined | GetTransactionsParams, options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTransactions>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getTransactions>>, TError, Awaited<ReturnType<typeof getTransactions>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get transaction history */
export declare function useGetTransactions<TData = Awaited<ReturnType<typeof getTransactions>>, TError = ErrorType<unknown>>(params?: GetTransactionsParams, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTransactions>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getTransactions>>, TError, Awaited<ReturnType<typeof getTransactions>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get transaction history */
export declare function useGetTransactions<TData = Awaited<ReturnType<typeof getTransactions>>, TError = ErrorType<unknown>>(params?: GetTransactionsParams, options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getTransactions>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getCreateDepositUrl: () => string;
/**
 * @summary Create a deposit via Mobile Money
 */
export declare const createDeposit: (depositBody: DepositBody, options?: Parameters<typeof customFetch>[1]) => Promise<TransactionResponse>;
export declare const getCreateDepositMutationKey: () => readonly ["createDeposit"];
export declare const getCreateDepositMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createDeposit>>, TError, CreateDepositMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof createDeposit>>, TError, CreateDepositMutationVariables, TContext>;
export type CreateDepositMutationResult = NonNullable<Awaited<ReturnType<typeof createDeposit>>>;
export type CreateDepositMutationBody = BodyType<DepositBody>;
export type CreateDepositMutationError = ErrorType<ErrorResponse>;
export type CreateDepositMutationVariables = {
    data: BodyType<DepositBody>;
};
/** @summary Create a deposit via Mobile Money */
export declare const useCreateDeposit: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createDeposit>>, TError, CreateDepositMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof createDeposit>>, TError, CreateDepositMutationVariables, TContext>;
export declare const getCreateWithdrawalUrl: () => string;
/**
 * @summary Create a withdrawal
 */
export declare const createWithdrawal: (withdrawBody: WithdrawBody, options?: Parameters<typeof customFetch>[1]) => Promise<TransactionResponse>;
export declare const getCreateWithdrawalMutationKey: () => readonly ["createWithdrawal"];
export declare const getCreateWithdrawalMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createWithdrawal>>, TError, CreateWithdrawalMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof createWithdrawal>>, TError, CreateWithdrawalMutationVariables, TContext>;
export type CreateWithdrawalMutationResult = NonNullable<Awaited<ReturnType<typeof createWithdrawal>>>;
export type CreateWithdrawalMutationBody = BodyType<WithdrawBody>;
export type CreateWithdrawalMutationError = ErrorType<ErrorResponse>;
export type CreateWithdrawalMutationVariables = {
    data: BodyType<WithdrawBody>;
};
/** @summary Create a withdrawal */
export declare const useCreateWithdrawal: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createWithdrawal>>, TError, CreateWithdrawalMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof createWithdrawal>>, TError, CreateWithdrawalMutationVariables, TContext>;
export declare const getCreateTransferUrl: () => string;
/**
 * @summary Transfer between wallets
 */
export declare const createTransfer: (transferBody: TransferBody, options?: Parameters<typeof customFetch>[1]) => Promise<TransactionResponse>;
export declare const getCreateTransferMutationKey: () => readonly ["createTransfer"];
export declare const getCreateTransferMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createTransfer>>, TError, CreateTransferMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof createTransfer>>, TError, CreateTransferMutationVariables, TContext>;
export type CreateTransferMutationResult = NonNullable<Awaited<ReturnType<typeof createTransfer>>>;
export type CreateTransferMutationBody = BodyType<TransferBody>;
export type CreateTransferMutationError = ErrorType<ErrorResponse>;
export type CreateTransferMutationVariables = {
    data: BodyType<TransferBody>;
};
/** @summary Transfer between wallets */
export declare const useCreateTransfer: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createTransfer>>, TError, CreateTransferMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof createTransfer>>, TError, CreateTransferMutationVariables, TContext>;
export declare const getGetFeePreviewUrl: () => string;
/**
 * @summary Preview fees for a transaction
 */
export declare const getFeePreview: (feePreviewBody: FeePreviewBody, options?: Parameters<typeof customFetch>[1]) => Promise<FeeBreakdown>;
export declare const getGetFeePreviewMutationKey: () => readonly ["getFeePreview"];
export declare const getGetFeePreviewMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof getFeePreview>>, TError, GetFeePreviewMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof getFeePreview>>, TError, GetFeePreviewMutationVariables, TContext>;
export type GetFeePreviewMutationResult = NonNullable<Awaited<ReturnType<typeof getFeePreview>>>;
export type GetFeePreviewMutationBody = BodyType<FeePreviewBody>;
export type GetFeePreviewMutationError = ErrorType<unknown>;
export type GetFeePreviewMutationVariables = {
    data: BodyType<FeePreviewBody>;
};
/** @summary Preview fees for a transaction */
export declare const useGetFeePreview: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof getFeePreview>>, TError, GetFeePreviewMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient) => UseMutationResult<Awaited<ReturnType<typeof getFeePreview>>, TError, GetFeePreviewMutationVariables, TContext>;
export declare const getGetDashboardSummaryUrl: () => string;
/**
 * @summary Get dashboard summary stats
 */
export declare const getDashboardSummary: (options?: Parameters<typeof customFetch>[1]) => Promise<DashboardSummary>;
export declare const getGetDashboardSummaryQueryKey: () => readonly ["/api/dashboard/summary"];
export declare const getGetDashboardSummaryQueryOptions: <TData = Awaited<ReturnType<typeof getDashboardSummary>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getDashboardSummary>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getDashboardSummary>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetDashboardSummaryQueryResult = NonNullable<Awaited<ReturnType<typeof getDashboardSummary>>>;
export type GetDashboardSummaryQueryError = ErrorType<unknown>;
/** @summary Get dashboard summary stats */
export declare function useGetDashboardSummary<TData = Awaited<ReturnType<typeof getDashboardSummary>>, TError = ErrorType<unknown>>(options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getDashboardSummary>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getDashboardSummary>>, TError, Awaited<ReturnType<typeof getDashboardSummary>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get dashboard summary stats */
export declare function useGetDashboardSummary<TData = Awaited<ReturnType<typeof getDashboardSummary>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getDashboardSummary>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getDashboardSummary>>, TError, Awaited<ReturnType<typeof getDashboardSummary>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get dashboard summary stats */
export declare function useGetDashboardSummary<TData = Awaited<ReturnType<typeof getDashboardSummary>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getDashboardSummary>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getGetRecentActivityUrl: () => string;
/**
 * @summary Get recent transactions for activity feed
 */
export declare const getRecentActivity: (options?: Parameters<typeof customFetch>[1]) => Promise<Transaction[]>;
export declare const getGetRecentActivityQueryKey: () => readonly ["/api/dashboard/recent-activity"];
export declare const getGetRecentActivityQueryOptions: <TData = Awaited<ReturnType<typeof getRecentActivity>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRecentActivity>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getRecentActivity>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetRecentActivityQueryResult = NonNullable<Awaited<ReturnType<typeof getRecentActivity>>>;
export type GetRecentActivityQueryError = ErrorType<unknown>;
/** @summary Get recent transactions for activity feed */
export declare function useGetRecentActivity<TData = Awaited<ReturnType<typeof getRecentActivity>>, TError = ErrorType<unknown>>(options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRecentActivity>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getRecentActivity>>, TError, Awaited<ReturnType<typeof getRecentActivity>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get recent transactions for activity feed */
export declare function useGetRecentActivity<TData = Awaited<ReturnType<typeof getRecentActivity>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRecentActivity>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getRecentActivity>>, TError, Awaited<ReturnType<typeof getRecentActivity>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get recent transactions for activity feed */
export declare function useGetRecentActivity<TData = Awaited<ReturnType<typeof getRecentActivity>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getRecentActivity>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export declare const getGetVolumeChartUrl: () => string;
/**
 * @summary Get 7-day transaction volume data
 */
export declare const getVolumeChart: (options?: Parameters<typeof customFetch>[1]) => Promise<VolumeDataPoint[]>;
export declare const getGetVolumeChartQueryKey: () => readonly ["/api/dashboard/volume-chart"];
export declare const getGetVolumeChartQueryOptions: <TData = Awaited<ReturnType<typeof getVolumeChart>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getVolumeChart>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getVolumeChart>>, TError, TData> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export type GetVolumeChartQueryResult = NonNullable<Awaited<ReturnType<typeof getVolumeChart>>>;
export type GetVolumeChartQueryError = ErrorType<unknown>;
/** @summary Get 7-day transaction volume data */
export declare function useGetVolumeChart<TData = Awaited<ReturnType<typeof getVolumeChart>>, TError = ErrorType<unknown>>(options: {
    query: Partial<UseQueryOptions<Awaited<ReturnType<typeof getVolumeChart>>, TError, TData>> & Pick<DefinedInitialDataOptions<Awaited<ReturnType<typeof getVolumeChart>>, TError, Awaited<ReturnType<typeof getVolumeChart>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): DefinedUseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get 7-day transaction volume data */
export declare function useGetVolumeChart<TData = Awaited<ReturnType<typeof getVolumeChart>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getVolumeChart>>, TError, TData>> & Pick<UndefinedInitialDataOptions<Awaited<ReturnType<typeof getVolumeChart>>, TError, Awaited<ReturnType<typeof getVolumeChart>>>, 'initialData'>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
/** @summary Get 7-day transaction volume data */
export declare function useGetVolumeChart<TData = Awaited<ReturnType<typeof getVolumeChart>>, TError = ErrorType<unknown>>(options?: {
    query?: Partial<UseQueryOptions<Awaited<ReturnType<typeof getVolumeChart>>, TError, TData>>;
    request?: SecondParameter<typeof customFetch>;
}, queryClient?: QueryClient): UseQueryResult<TData, TError> & {
    queryKey: DataTag<QueryKey, TData, TError>;
};
export {};
//# sourceMappingURL=api.d.ts.map