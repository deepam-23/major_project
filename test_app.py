import unittest
from backend.app import create_app
from seed_data import run_seed

class TestDigitalTwinApp(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.app.config['TESTING'] = True
        run_seed(cls.app)

    def setUp(self):
        self.client = self.app.test_client()

    def test_1_public_apis(self):
        # 1. Test public faculty endpoint
        res = self.client.get('/api/public/faculty')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data['success'])
        self.assertGreaterEqual(data['count'], 1)

        # 2. Test public achievements endpoint
        res = self.client.get('/api/public/achievements')
        self.assertEqual(res.status_code, 200)

        # 3. Test public placements endpoint
        res = self.client.get('/api/public/placements')
        self.assertEqual(res.status_code, 200)

        # 4. Test public summary endpoint
        res = self.client.get('/api/public/department-summary')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()['college'], 'Basaveshwar Engineering College, Bagalkote')

    def test_2_auth_and_roles(self):
        # HOD Login
        res = self.client.post('/api/auth/login', json={
            'email': 'hod.aiml@becbgk.edu',
            'password': 'Password123'
        })
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        token = data['token']
        headers = {'Authorization': f'Bearer {token}'}

        # HOD Command Center Test
        res = self.client.get('/api/hod/command-center', headers=headers)
        self.assertEqual(res.status_code, 200, f"Error payload: {res.get_json()}")
        cmd_data = res.get_json()
        self.assertGreaterEqual(cmd_data['metrics']['total_faculty'], 1)

        # Student Login Test
        res = self.client.post('/api/auth/login', json={
            'email': '2ba22ai042@becbgk.edu',
            'password': 'Password123'
        })
        self.assertEqual(res.status_code, 200)
        std_token = res.get_json()['token']
        std_headers = {'Authorization': f'Bearer {std_token}'}

        # Student Profile Test
        res = self.client.get('/api/student/profile', headers=std_headers)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()['profile']['usn'], '2BA22AI042')

if __name__ == '__main__':
    unittest.main()
