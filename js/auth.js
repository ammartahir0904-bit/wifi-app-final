 /* auth.js – Authentication helper functions
 *
 * Admin functions: login, signup, logout, checkAdminSession
 * Client functions: clientLogin, clientRegister, clientLogout, checkClientSession
 *
 * Requires utils.js to be loaded first.
 */

// ----- ADMIN AUTH -----
async function login(username, password) {
    const data = await apiCall('admin_login', 'POST', { username, password });
    if (data.success && data.csrf_token) {
        setCsrfToken(data.csrf_token);
    }
    return data;
}

async function signup(username, password, secretKey) {
    return await apiCall('signup', 'POST', { username, password, secret_key: secretKey });
}

async function logout() {
    return await apiCall('admin_logout', 'POST');
}

async function checkAdminSession() {
    const data = await apiCall('check_admin_session', 'GET');
    if (data.logged_in && data.csrf_token) {
        setCsrfToken(data.csrf_token);
    }
    return data;
}

// ----- CLIENT AUTH -----
async function clientLogin(email, password) {
    const data = await apiCall('client_login', 'POST', { email, password });
    if (data.success && data.csrf_token) {
        setCsrfToken(data.csrf_token);
    }
    return data;
}

async function clientRegister(fullName, email, phone, password) {
    return await apiCall('client_register', 'POST', { full_name: fullName, email, phone, password });
}

async function clientLogout() {
    return await apiCall('client_logout', 'POST');
}

async function checkClientSession() {
    const data = await apiCall('check_client_session', 'GET');
    if (data.logged_in && data.csrf_token) {
        setCsrfToken(data.csrf_token);
    }
    return data;
}
