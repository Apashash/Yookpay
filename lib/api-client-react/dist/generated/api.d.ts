import type { QueryKey, UseMutationOptions, UseMutationResult, UseQueryOptions, UseQueryResult } from '@tanstack/react-query';
import type { ActionMessage, AdminMfaEnableBody, AdminMfaEnabledResponse, AuthSuccessResponse, CsrfResponse, DashboardSummary, DeleteAdminUser200, DeleteAdminUserBody, DepositBody, ErrorResponse, FeeBreakdown, FeePreviewBody, GetAdminKycSubmissions200, GetAdminKycSubmissionsParams, GetTransactionsParams, HealthStatus, LoginBody, LoginResponse, PasswordResetCompleteBody, PasswordResetLinkResolveBody, PasswordResetLinkResolveResponse, PasswordResetRequestBody, PasswordResetVerifyBody, RegisterBody, SuccessResponse, Transaction, TransactionListResponse, TransactionResponse, TransferBody, User, VolumeDataPoint, Wallet, WithdrawBody } from './api.schemas.ts';
import { customFetch } from '../custom-fetch.ts';
import type { ErrorType, BodyType } from '../custom-fetch.ts';
type AwaitedInput<T> = PromiseLike<T> | T;
type Awaited<O> = O extends AwaitedInput<infer T> ? T : never;
type SecondParameter<T extends (...args: never) => unknown> = Parameters<T>[1];
export declare const getDeleteAdminUserUrl: (id: number) => string;
/**
 * Administrator only. Self-deletion and deletion of administrator accounts are forbidden. Pending transactions block deletion.
 * @summary Permanently delete a user and associated data
 */
export declare const deleteAdminUser: (id: number, deleteAdminUserBody: DeleteAdminUserBody, options?: Parameters<typeof customFetch>[1]) => Promise<DeleteAdminUser200>;
export declare const getDeleteAdminUserMutationKey: () => readonly ["deleteAdminUser"];
export declare const getDeleteAdminUserMutationOptions: <TError = ErrorType<void>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof deleteAdminUser>>, TError, DeleteAdminUserMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof deleteAdminUser>>, TError, DeleteAdminUserMutationVariables, TContext>;
export type DeleteAdminUserMutationResult = NonNullable<Awaited<ReturnType<typeof deleteAdminUser>>>;
export type DeleteAdminUserMutationBody = BodyType<DeleteAdminUserBody>;
export type DeleteAdminUserMutationError = ErrorType<void>;
export type DeleteAdminUserMutationVariables = {
    id: number;
    data: BodyType<DeleteAdminUserBody>;
};
/**
* Administrator only. Self-deletion and deletion of administrator accounts are forbidden. Pending transactions block deletion.
* @summary Permanently delete a user and associated data
*/
export declare const useDeleteAdminUser: <TError = ErrorType<void>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof deleteAdminUser>>, TError, DeleteAdminUserMutationVariables, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof deleteAdminUser>>, TError, DeleteAdminUserMutationVariables, TContext>;
export declare const getGetAdminKycSubmissionsUrl: (params?: GetAdminKycSubmissionsParams) => string;
/**
 * @summary List KYC and KYB submissions, optionally for one user
 */
export declare const getAdminKycSubmissions: (params?: GetAdminKycSubmissionsParams, options?: Parameters<typeof customFetch>[1]) => Promise<GetAdminKycSubmissions200>;
export declare const getGetAdminKycSubmissionsQueryKey: (params?: GetAdminKycSubmissionsParams) => readonly ["/api/admin/kyc", ...GetAdminKycSubmissionsParams[]];
export declare const getGetAdminKycSubmissionsQueryOptions: <TData = Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError = ErrorType<void>>(params?: GetAdminKycSubmissionsParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetAdminKycSubmissionsQueryResult = NonNullable<Awaited<ReturnType<typeof getAdminKycSubmissions>>>;
export type GetAdminKycSubmissionsQueryError = ErrorType<void>;
/** @summary List KYC and KYB submissions, optionally for one user */
export declare function useGetAdminKycSubmissions<TData = Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError = ErrorType<void>>(params?: GetAdminKycSubmissionsParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getAdminKycSubmissions>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getHealthCheckUrl: () => string;
/**
 * @summary Health check
 */
export declare const healthCheck: (options?: Parameters<typeof customFetch>[1]) => Promise<HealthStatus>;
export declare const getHealthCheckQueryKey: () => readonly ["/api/healthz"];
export declare const getHealthCheckQueryOptions: <TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData> & {
    queryKey: QueryKey;
};
export type HealthCheckQueryResult = NonNullable<Awaited<ReturnType<typeof healthCheck>>>;
export type HealthCheckQueryError = ErrorType<unknown>;
/** @summary Health check */
export declare function useHealthCheck<TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getGetCsrfTokenUrl: () => string;
/**
 * @summary Issue a CSRF token and cookie
 */
export declare const getCsrfToken: (options?: Parameters<typeof customFetch>[1]) => Promise<CsrfResponse>;
export declare const getGetCsrfTokenQueryKey: () => readonly ["/api/auth/csrf"];
export declare const getGetCsrfTokenQueryOptions: <TData = Awaited<ReturnType<typeof getCsrfToken>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getCsrfToken>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getCsrfToken>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetCsrfTokenQueryResult = NonNullable<Awaited<ReturnType<typeof getCsrfToken>>>;
export type GetCsrfTokenQueryError = ErrorType<unknown>;
/** @summary Issue a CSRF token and cookie */
export declare function useGetCsrfToken<TData = Awaited<ReturnType<typeof getCsrfToken>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getCsrfToken>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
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
}) => UseMutationResult<Awaited<ReturnType<typeof register>>, TError, RegisterMutationVariables, TContext>;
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
}) => UseMutationResult<Awaited<ReturnType<typeof login>>, TError, LoginMutationVariables, TContext>;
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
}) => UseMutationResult<Awaited<ReturnType<typeof requestPasswordReset>>, TError, RequestPasswordResetMutationVariables, TContext>;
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
}) => UseMutationResult<Awaited<ReturnType<typeof verifyPasswordResetCode>>, TError, VerifyPasswordResetCodeMutationVariables, TContext>;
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
}) => UseMutationResult<Awaited<ReturnType<typeof resolvePasswordResetLink>>, TError, ResolvePasswordResetLinkMutationVariables, TContext>;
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
}) => UseMutationResult<Awaited<ReturnType<typeof completePasswordReset>>, TError, CompletePasswordResetMutationVariables, TContext>;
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
}) => UseMutationResult<Awaited<ReturnType<typeof enableAdminMfa>>, TError, EnableAdminMfaMutationVariables, TContext>;
export declare const getMigrateSessionUrl: () => string;
/**
 * @summary Exchange a legacy bearer session for a secure cookie
 */
export declare const migrateSession: (options?: Parameters<typeof customFetch>[1]) => Promise<AuthSuccessResponse>;
export declare const getMigrateSessionMutationKey: () => readonly ["migrateSession"];
export declare const getMigrateSessionMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof migrateSession>>, TError, void, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof migrateSession>>, TError, void, TContext>;
export type MigrateSessionMutationResult = NonNullable<Awaited<ReturnType<typeof migrateSession>>>;
export type MigrateSessionMutationError = ErrorType<ErrorResponse>;
/** @summary Exchange a legacy bearer session for a secure cookie */
export declare const useMigrateSession: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof migrateSession>>, TError, void, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof migrateSession>>, TError, void, TContext>;
export declare const getLogoutUrl: () => string;
/**
 * @summary End the current browser session
 */
export declare const logout: (options?: Parameters<typeof customFetch>[1]) => Promise<SuccessResponse>;
export declare const getLogoutMutationKey: () => readonly ["logout"];
export declare const getLogoutMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof logout>>, TError, void, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationOptions<Awaited<ReturnType<typeof logout>>, TError, void, TContext>;
export type LogoutMutationResult = NonNullable<Awaited<ReturnType<typeof logout>>>;
export type LogoutMutationError = ErrorType<unknown>;
/** @summary End the current browser session */
export declare const useLogout: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof logout>>, TError, void, TContext>;
    request?: SecondParameter<typeof customFetch>;
}) => UseMutationResult<Awaited<ReturnType<typeof logout>>, TError, void, TContext>;
export declare const getGetMeUrl: () => string;
/**
 * @summary Get current user
 */
export declare const getMe: (options?: Parameters<typeof customFetch>[1]) => Promise<User>;
export declare const getGetMeQueryKey: () => readonly ["/api/auth/me"];
export declare const getGetMeQueryOptions: <TData = Awaited<ReturnType<typeof getMe>>, TError = ErrorType<ErrorResponse>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getMe>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getMe>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetMeQueryResult = NonNullable<Awaited<ReturnType<typeof getMe>>>;
export type GetMeQueryError = ErrorType<ErrorResponse>;
/** @summary Get current user */
export declare function useGetMe<TData = Awaited<ReturnType<typeof getMe>>, TError = ErrorType<ErrorResponse>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getMe>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getGetWalletsUrl: () => string;
/**
 * @summary Get all wallets for current user
 */
export declare const getWallets: (options?: Parameters<typeof customFetch>[1]) => Promise<Wallet[]>;
export declare const getGetWalletsQueryKey: () => readonly ["/api/wallets"];
export declare const getGetWalletsQueryOptions: <TData = Awaited<ReturnType<typeof getWallets>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getWallets>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getWallets>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetWalletsQueryResult = NonNullable<Awaited<ReturnType<typeof getWallets>>>;
export type GetWalletsQueryError = ErrorType<unknown>;
/** @summary Get all wallets for current user */
export declare function useGetWallets<TData = Awaited<ReturnType<typeof getWallets>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getWallets>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getGetTransactionsUrl: (params?: GetTransactionsParams) => string;
/**
 * @summary Get transaction history
 */
export declare const getTransactions: (params?: GetTransactionsParams, options?: Parameters<typeof customFetch>[1]) => Promise<TransactionListResponse>;
export declare const getGetTransactionsQueryKey: (params?: GetTransactionsParams) => readonly ["/api/transactions", ...GetTransactionsParams[]];
export declare const getGetTransactionsQueryOptions: <TData = Awaited<ReturnType<typeof getTransactions>>, TError = ErrorType<unknown>>(params?: GetTransactionsParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getTransactions>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getTransactions>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetTransactionsQueryResult = NonNullable<Awaited<ReturnType<typeof getTransactions>>>;
export type GetTransactionsQueryError = ErrorType<unknown>;
/** @summary Get transaction history */
export declare function useGetTransactions<TData = Awaited<ReturnType<typeof getTransactions>>, TError = ErrorType<unknown>>(params?: GetTransactionsParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getTransactions>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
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
}) => UseMutationResult<Awaited<ReturnType<typeof createDeposit>>, TError, CreateDepositMutationVariables, TContext>;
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
}) => UseMutationResult<Awaited<ReturnType<typeof createWithdrawal>>, TError, CreateWithdrawalMutationVariables, TContext>;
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
}) => UseMutationResult<Awaited<ReturnType<typeof createTransfer>>, TError, CreateTransferMutationVariables, TContext>;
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
}) => UseMutationResult<Awaited<ReturnType<typeof getFeePreview>>, TError, GetFeePreviewMutationVariables, TContext>;
export declare const getGetDashboardSummaryUrl: () => string;
/**
 * @summary Get dashboard summary stats
 */
export declare const getDashboardSummary: (options?: Parameters<typeof customFetch>[1]) => Promise<DashboardSummary>;
export declare const getGetDashboardSummaryQueryKey: () => readonly ["/api/dashboard/summary"];
export declare const getGetDashboardSummaryQueryOptions: <TData = Awaited<ReturnType<typeof getDashboardSummary>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getDashboardSummary>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getDashboardSummary>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetDashboardSummaryQueryResult = NonNullable<Awaited<ReturnType<typeof getDashboardSummary>>>;
export type GetDashboardSummaryQueryError = ErrorType<unknown>;
/** @summary Get dashboard summary stats */
export declare function useGetDashboardSummary<TData = Awaited<ReturnType<typeof getDashboardSummary>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getDashboardSummary>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getGetRecentActivityUrl: () => string;
/**
 * @summary Get recent transactions for activity feed
 */
export declare const getRecentActivity: (options?: Parameters<typeof customFetch>[1]) => Promise<Transaction[]>;
export declare const getGetRecentActivityQueryKey: () => readonly ["/api/dashboard/recent-activity"];
export declare const getGetRecentActivityQueryOptions: <TData = Awaited<ReturnType<typeof getRecentActivity>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getRecentActivity>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getRecentActivity>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetRecentActivityQueryResult = NonNullable<Awaited<ReturnType<typeof getRecentActivity>>>;
export type GetRecentActivityQueryError = ErrorType<unknown>;
/** @summary Get recent transactions for activity feed */
export declare function useGetRecentActivity<TData = Awaited<ReturnType<typeof getRecentActivity>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getRecentActivity>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getGetVolumeChartUrl: () => string;
/**
 * @summary Get 7-day transaction volume data
 */
export declare const getVolumeChart: (options?: Parameters<typeof customFetch>[1]) => Promise<VolumeDataPoint[]>;
export declare const getGetVolumeChartQueryKey: () => readonly ["/api/dashboard/volume-chart"];
export declare const getGetVolumeChartQueryOptions: <TData = Awaited<ReturnType<typeof getVolumeChart>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getVolumeChart>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getVolumeChart>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetVolumeChartQueryResult = NonNullable<Awaited<ReturnType<typeof getVolumeChart>>>;
export type GetVolumeChartQueryError = ErrorType<unknown>;
/** @summary Get 7-day transaction volume data */
export declare function useGetVolumeChart<TData = Awaited<ReturnType<typeof getVolumeChart>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getVolumeChart>>, TError, TData>;
    request?: SecondParameter<typeof customFetch>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export {};
//# sourceMappingURL=api.d.ts.map